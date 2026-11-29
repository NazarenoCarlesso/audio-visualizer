#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod user_presets;

use std::{collections::VecDeque, sync::Arc, thread, time::Duration};

use anyhow::{Context, Result};
use cpal::traits::{DeviceTrait, HostTrait};
use futures_util::SinkExt;
use realfft::{num_complex::Complex, RealFftPlanner, RealToComplex};
use tokio::{
    net::{TcpListener, TcpStream},
    sync::{oneshot, watch},
};
use tokio_tungstenite::{accept_async, tungstenite::Message};
use wasapi::{initialize_mta, DeviceEnumerator, Direction, SampleType, StreamMode, WaveFormat};

const FFT_SIZE: usize = 2048;
const FFT_HOP_SIZE: usize = FFT_SIZE / 2;
const CHANNELS: usize = 2;
const BANDS: usize = 64;
const SAMPLE_RATE: usize = 48_000;
const TARGET_RMS: f32 = 0.08;
const SILENCE_THRESHOLD_RMS: f32 = 0.0005;
const MIN_AUTO_GAIN: f32 = 0.25;
const MAX_AUTO_GAIN: f32 = 32.0;
const GAIN_UP_TIME_SECONDS: f32 = 5.0;
const GAIN_DOWN_TIME_SECONDS: f32 = 5.0;
const SILENCE_RESET_TIME_SECONDS: f32 = 0.25;

struct AutoGain {
    gain: f32,
}

impl Default for AutoGain {
    fn default() -> Self {
        Self { gain: 1.0 }
    }
}

impl AutoGain {
    fn apply(&mut self, samples: &mut [f32], frame_duration_seconds: f32) -> bool {
        let rms = (samples.iter().map(|sample| sample * sample).sum::<f32>()
            / samples.len() as f32)
            .sqrt();

        if rms < SILENCE_THRESHOLD_RMS {
            let smoothing = 1.0 - (-frame_duration_seconds / SILENCE_RESET_TIME_SECONDS).exp();
            self.gain += (1.0 - self.gain) * smoothing;
            samples.fill(0.0);
            return false;
        }

        let target_gain = (TARGET_RMS / rms).clamp(MIN_AUTO_GAIN, MAX_AUTO_GAIN);
        let time_constant = if target_gain < self.gain {
            GAIN_DOWN_TIME_SECONDS
        } else {
            GAIN_UP_TIME_SECONDS
        };
        let smoothing = 1.0 - (-frame_duration_seconds / time_constant).exp();
        self.gain += (target_gain - self.gain) * smoothing;

        for sample in samples {
            *sample *= self.gain;
        }
        true
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            user_presets::list_user_presets,
            user_presets::save_user_preset,
            user_presets::save_user_background,
            user_presets::delete_user_preset,
        ])
        .setup(|_app| {
            tauri::async_runtime::spawn(async {
                if let Err(error) = run_audio_server().await {
                    eprintln!("Error en el servidor de audio: {error:#}");
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Error ejecutando la aplicación Tauri");
}

async fn run_audio_server() -> Result<()> {
    let output = cpal::default_host()
        .default_output_device()
        .context("No hay un dispositivo de salida predeterminado")?;
    eprintln!("Salida predeterminada: {}", output.name()?);

    let (frequency_tx, frequency_rx) = watch::channel(vec![0.0; BANDS]);
    let (ready_tx, ready_rx) = oneshot::channel();
    thread::Builder::new()
        .name("wasapi-loopback-fft".into())
        .spawn(move || capture_loop(frequency_tx, ready_tx))
        .context("No se pudo iniciar el hilo de captura")?;
    ready_rx
        .await
        .context("El hilo de captura terminó durante el arranque")??;

    let listener = TcpListener::bind("127.0.0.1:9001")
        .await
        .context("No se pudo abrir el WebSocket en 127.0.0.1:9001")?;
    println!("FFT disponible en ws://127.0.0.1:9001");

    loop {
        let (stream, _) = listener.accept().await?;
        tokio::spawn(serve_client(stream, frequency_rx.clone()));
    }
}

fn capture_loop(frequencies: watch::Sender<Vec<f32>>, ready: oneshot::Sender<Result<()>>) {
    let result = capture(frequencies, ready);
    if let Err(error) = result {
        eprintln!("Error de captura WASAPI: {error:#}");
    }
}

struct FftProcessor {
    sample_queue: VecDeque<f32>,
    fft: Arc<dyn RealToComplex<f32>>,
    input: Vec<f32>,
    processed_input: Vec<f32>,
    auto_gain: AutoGain,
    spectrum: Vec<Complex<f32>>,
    scratch: Vec<Complex<f32>>,
    window: Vec<f32>,
    hop_duration: f32,
    has_window: bool,
}

impl FftProcessor {
    fn new() -> Self {
        let mut planner = RealFftPlanner::<f32>::new();
        let fft = planner.plan_fft_forward(FFT_SIZE);
        let spectrum = fft.make_output_vec();
        let scratch = fft.make_scratch_vec();
        let window = (0..FFT_SIZE)
            .map(|i| 0.5 - 0.5 * (std::f32::consts::TAU * i as f32 / (FFT_SIZE - 1) as f32).cos())
            .collect();

        Self {
            sample_queue: VecDeque::with_capacity(FFT_SIZE * 2),
            fft,
            input: vec![0.0; FFT_SIZE],
            processed_input: vec![0.0; FFT_SIZE],
            auto_gain: AutoGain::default(),
            spectrum,
            scratch,
            window,
            hop_duration: FFT_HOP_SIZE as f32 / SAMPLE_RATE as f32,
            has_window: false,
        }
    }

    fn push_stereo_bytes(&mut self, bytes: &mut VecDeque<u8>) {
        let sample_bytes = CHANNELS * std::mem::size_of::<f32>();
        while bytes.len() >= sample_bytes {
            let left = take_f32(bytes);
            let right = take_f32(bytes);
            self.sample_queue.push_back((left + right) * 0.5);
        }
    }

    fn next_bands(&mut self) -> Result<Option<Vec<f32>>> {
        if self.has_window {
            if self.sample_queue.len() < FFT_HOP_SIZE {
                return Ok(None);
            }
            self.input.copy_within(FFT_HOP_SIZE.., 0);
            for sample in &mut self.input[FFT_SIZE - FFT_HOP_SIZE..] {
                *sample = self
                    .sample_queue
                    .pop_front()
                    .expect("se validó el tamaño del bloque");
            }
        } else {
            if self.sample_queue.len() < FFT_SIZE {
                return Ok(None);
            }
            for sample in &mut self.input {
                *sample = self
                    .sample_queue
                    .pop_front()
                    .expect("se validó el tamaño del bloque");
            }
            self.has_window = true;
        }

        self.processed_input.copy_from_slice(&self.input);
        let has_signal = self
            .auto_gain
            .apply(&mut self.processed_input, self.hop_duration);
        if !has_signal {
            return Ok(Some(vec![0.0; BANDS]));
        }

        for (sample, weight) in self.processed_input.iter_mut().zip(&self.window) {
            *sample *= weight;
        }
        self.fft
            .process_with_scratch(
                &mut self.processed_input,
                &mut self.spectrum,
                &mut self.scratch,
            )
            .context("Error calculando FFT")?;

        Ok(Some(spectrum_to_bands(&self.spectrum)))
    }
}

fn capture(frequencies: watch::Sender<Vec<f32>>, ready: oneshot::Sender<Result<()>>) -> Result<()> {
    initialize_mta()
        .ok()
        .context("No se pudo inicializar COM")?;

    let enumerator = DeviceEnumerator::new().context("No se pudo crear WASAPI enumerator")?;
    let device = enumerator
        .get_default_device(&Direction::Render)
        .context("No se encontró la salida WASAPI predeterminada")?;
    let mut audio_client = device
        .get_iaudioclient()
        .context("No se pudo abrir el cliente WASAPI")?;

    let format = WaveFormat::new(32, 32, &SampleType::Float, SAMPLE_RATE, CHANNELS, None);
    let (_, min_period) = audio_client
        .get_device_period()
        .context("No se pudo consultar el periodo del dispositivo")?;
    let mode = StreamMode::PollingShared {
        autoconvert: true,
        buffer_duration_hns: min_period,
    };
    audio_client
        .initialize_client(&format, &Direction::Capture, &mode)
        .context("No se pudo inicializar la captura WASAPI loopback")?;
    let capture_client = audio_client
        .get_audiocaptureclient()
        .context("No se pudo obtener el cliente de captura")?;
    audio_client
        .start_stream()
        .context("No se pudo iniciar WASAPI loopback")?;

    ready
        .send(Ok(()))
        .map_err(|_| anyhow::anyhow!("El proceso principal terminó antes de iniciar la captura"))?;
    println!("Capturando loopback WASAPI ({SAMPLE_RATE} Hz)");

    let mut byte_queue = VecDeque::with_capacity(FFT_SIZE * CHANNELS * 4 * 4);
    let mut processor = FftProcessor::new();

    loop {
        if audio_client
            .get_current_padding()
            .context("No se pudo consultar el buffer de captura WASAPI")?
            > 0
        {
            capture_client
                .read_from_device_to_deque(&mut byte_queue)
                .context("Error leyendo muestras WASAPI")?;
        }

        processor.push_stereo_bytes(&mut byte_queue);
        while let Some(bands) = processor.next_bands()? {
            frequencies.send_replace(bands);
        }

        thread::sleep(Duration::from_millis(5));
    }
}

fn spectrum_to_bands(spectrum: &[Complex<f32>]) -> Vec<f32> {
    let max_bin = spectrum.len() - 1;
    (0..BANDS)
        .map(|band| {
            let start = (max_bin as f32).powf(band as f32 / BANDS as f32).floor() as usize;
            let end = (max_bin as f32)
                .powf((band + 1) as f32 / BANDS as f32)
                .ceil() as usize;
            let start = start.clamp(1, max_bin);
            let end = end.clamp(start + 1, max_bin + 1);

            // El pico conserva las notas agudas estrechas sin promediar su energia
            // con todos los bins de la banda.
            let peak = spectrum[start..end]
                .iter()
                .map(|value| value.norm())
                .fold(0.0_f32, f32::max);
            (peak * 16.0 / FFT_SIZE as f32).clamp(0.0, 1.0)
        })
        .collect()
}

fn take_f32(bytes: &mut VecDeque<u8>) -> f32 {
    let sample = [
        bytes.pop_front().expect("se validó el tamaño del bloque"),
        bytes.pop_front().expect("se validó el tamaño del bloque"),
        bytes.pop_front().expect("se validó el tamaño del bloque"),
        bytes.pop_front().expect("se validó el tamaño del bloque"),
    ];
    f32::from_le_bytes(sample)
}

async fn serve_client(stream: TcpStream, frequencies: watch::Receiver<Vec<f32>>) {
    if let Err(error) = send_frequencies(stream, frequencies).await {
        eprintln!("Cliente WebSocket desconectado: {error}");
    }
}

async fn send_frequencies(
    stream: TcpStream,
    mut frequencies: watch::Receiver<Vec<f32>>,
) -> Result<()> {
    let mut socket = accept_async(stream)
        .await
        .context("No se pudo aceptar conexión WebSocket")?;

    loop {
        frequencies
            .changed()
            .await
            .context("La fuente FFT se cerró")?;
        let message = serde_json::to_string(&*frequencies.borrow())?;
        socket
            .send(Message::Text(message.into()))
            .await
            .context("No se pudieron enviar bandas FFT")?;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn equally_strong_notes_have_comparable_levels_across_the_spectrum() {
        let mut low_note = vec![Complex::new(0.0, 0.0); FFT_SIZE / 2 + 1];
        let mut mid_note = low_note.clone();
        let mut high_note = low_note.clone();
        low_note[4] = Complex::new(20.0, 0.0);
        mid_note[18] = Complex::new(20.0, 0.0);
        high_note[128] = Complex::new(20.0, 0.0);

        let peak_level = |spectrum: &[Complex<f32>]| {
            spectrum_to_bands(spectrum)
                .into_iter()
                .fold(0.0_f32, f32::max)
        };

        let low_level = peak_level(&low_note);
        let mid_level = peak_level(&mid_note);
        let high_level = peak_level(&high_note);
        assert!(low_level > 0.0);
        assert!((low_level - mid_level).abs() < 1e-6);
        assert!((mid_level - high_level).abs() < 1e-6);
    }

    #[test]
    fn spectrum_conversion_only_applies_fft_level_scaling() {
        let mut spectrum = vec![Complex::new(0.0, 0.0); FFT_SIZE / 2 + 1];
        spectrum[128] = Complex::new(20.0, 0.0);

        let bands = spectrum_to_bands(&spectrum);
        let expected_level = 20.0 * 16.0 / FFT_SIZE as f32;

        assert!(bands
            .iter()
            .any(|level| (*level - expected_level).abs() < 1e-6));
    }

    #[test]
    fn auto_gain_brings_different_input_levels_to_a_similar_target() {
        let mut quiet_gain = AutoGain::default();
        let mut loud_gain = AutoGain::default();
        let mut quiet_rms = 0.0;
        let mut loud_rms = 0.0;

        const TEST_FRAMES: usize = 700;
        for frame in 0..TEST_FRAMES {
            let mut quiet_frame: Vec<f32> = (0..FFT_SIZE)
                .map(|sample| {
                    0.01 * (std::f32::consts::TAU * 1_000.0 * (frame * FFT_SIZE + sample) as f32
                        / SAMPLE_RATE as f32)
                        .sin()
                })
                .collect();
            let mut loud_frame: Vec<f32> = quiet_frame.iter().map(|sample| sample * 10.0).collect();
            let frame_duration = FFT_SIZE as f32 / SAMPLE_RATE as f32;

            quiet_gain.apply(&mut quiet_frame, frame_duration);
            loud_gain.apply(&mut loud_frame, frame_duration);

            if frame == TEST_FRAMES - 1 {
                quiet_rms = sample_rms(&quiet_frame);
                loud_rms = sample_rms(&loud_frame);
            }
        }

        assert!((quiet_rms - loud_rms).abs() < 0.005);
        assert!((quiet_rms - TARGET_RMS).abs() < 0.01);
        assert!((loud_rms - TARGET_RMS).abs() < 0.01);
    }

    #[test]
    fn auto_gain_mutes_silence_instead_of_amplifying_noise() {
        let mut auto_gain = AutoGain::default();
        let mut silence = vec![0.0001; FFT_SIZE];

        assert!(!auto_gain.apply(&mut silence, FFT_SIZE as f32 / SAMPLE_RATE as f32));
        assert!(silence.iter().all(|sample| *sample == 0.0));
    }

    fn sample_rms(samples: &[f32]) -> f32 {
        (samples.iter().map(|sample| sample * sample).sum::<f32>() / samples.len() as f32).sqrt()
    }

    #[test]
    fn spectrum_to_bands_returns_exact_band_count_and_clamps_range() {
        let silent = vec![Complex::new(0.0, 0.0); FFT_SIZE / 2 + 1];
        let silent_bands = spectrum_to_bands(&silent);
        assert_eq!(silent_bands.len(), BANDS);
        assert!(silent_bands.iter().all(|&value| value == 0.0));

        let mut loud = silent;
        loud[64] = Complex::new(10_000.0, 0.0);
        let loud_bands = spectrum_to_bands(&loud);
        assert_eq!(loud_bands.len(), BANDS);
        assert!(loud_bands.iter().all(|&value| (0.0..=1.0).contains(&value)));
        assert!(loud_bands.iter().any(|&value| (value - 1.0).abs() < 1e-6));
    }

    #[test]
    fn auto_gain_respects_min_and_max_bounds_and_resets_during_silence() {
        let frame_duration = FFT_HOP_SIZE as f32 / SAMPLE_RATE as f32;

        let mut loud_gain = AutoGain::default();
        for _ in 0..1000 {
            let mut loud = vec![10.0; FFT_SIZE];
            assert!(loud_gain.apply(&mut loud, frame_duration));
        }
        assert!(loud_gain.gain >= MIN_AUTO_GAIN - 1e-6);
        assert!((loud_gain.gain - MIN_AUTO_GAIN).abs() < 0.05);

        let mut quiet_gain = AutoGain::default();
        for _ in 0..1000 {
            let mut quiet = vec![0.001; FFT_SIZE];
            assert!(quiet_gain.apply(&mut quiet, frame_duration));
        }
        assert!(quiet_gain.gain <= MAX_AUTO_GAIN + 1e-6);
        assert!((quiet_gain.gain - MAX_AUTO_GAIN).abs() < 0.5);

        for _ in 0..200 {
            let mut silence = vec![0.0; FFT_SIZE];
            assert!(!quiet_gain.apply(&mut silence, frame_duration));
        }
        assert!((quiet_gain.gain - 1.0).abs() < 0.05);
    }

    #[test]
    fn take_f32_decodes_little_endian_samples() {
        let expected = [0.0_f32, 1.25_f32, -0.75_f32];
        let mut bytes: VecDeque<u8> = expected
            .iter()
            .flat_map(|sample| sample.to_le_bytes())
            .collect();

        for value in expected {
            assert_eq!(take_f32(&mut bytes), value);
        }
        assert!(bytes.is_empty());
    }

    #[tokio::test]
    async fn send_frequencies_streams_json_bands_over_websocket() {
        use futures_util::StreamExt;

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let (tx, rx) = watch::channel(vec![0.0; BANDS]);

        let server = tokio::spawn(async move {
            let (stream, _) = listener.accept().await.unwrap();
            let _ = send_frequencies(stream, rx).await;
        });

        let (mut client, _) = tokio_tungstenite::connect_async(format!("ws://{addr}"))
            .await
            .unwrap();

        let expected: Vec<f32> = (0..BANDS).map(|i| i as f32 / BANDS as f32).collect();
        tx.send_replace(expected.clone());

        let message = client.next().await.unwrap().unwrap();
        let received: Vec<f32> = serde_json::from_str(message.to_text().unwrap()).unwrap();
        assert_eq!(received, expected);

        drop(tx);
        server.abort();
    }

    fn stereo_bytes_from_mono(samples: &[f32]) -> VecDeque<u8> {
        samples
            .iter()
            .flat_map(|&sample| {
                let bytes = sample.to_le_bytes();
                [
                    bytes[0], bytes[1], bytes[2], bytes[3], bytes[0], bytes[1], bytes[2], bytes[3],
                ]
            })
            .collect()
    }

    #[test]
    fn fft_processor_waits_for_full_window_then_advances_by_hop_size() {
        let mut processor = FftProcessor::new();

        let mut partial = stereo_bytes_from_mono(&vec![0.1; FFT_SIZE - 1]);
        processor.push_stereo_bytes(&mut partial);
        assert!(processor.next_bands().unwrap().is_none());

        let mut last_sample = stereo_bytes_from_mono(&[0.1]);
        processor.push_stereo_bytes(&mut last_sample);
        let first_frame = processor.next_bands().unwrap();
        assert_eq!(first_frame.as_ref().map(Vec::len), Some(BANDS));
        assert!(processor.next_bands().unwrap().is_none());

        let mut next_hop = stereo_bytes_from_mono(&vec![0.1; FFT_HOP_SIZE]);
        processor.push_stereo_bytes(&mut next_hop);
        let second_frame = processor.next_bands().unwrap();
        assert_eq!(second_frame.as_ref().map(Vec::len), Some(BANDS));
        assert!(processor.next_bands().unwrap().is_none());
    }

    #[test]
    fn fft_processor_detects_sine_wave_and_mutes_silence() {
        let mut processor = FftProcessor::new();
        let sine: Vec<f32> = (0..FFT_SIZE)
            .map(|i| 0.2 * (std::f32::consts::TAU * 1_000.0 * i as f32 / SAMPLE_RATE as f32).sin())
            .collect();

        let mut sine_bytes = stereo_bytes_from_mono(&sine);
        processor.push_stereo_bytes(&mut sine_bytes);
        let bands = processor.next_bands().unwrap().unwrap();
        assert_eq!(bands.len(), BANDS);
        assert!(bands.iter().copied().fold(0.0_f32, f32::max) > 0.1);

        let mut silence_bytes = stereo_bytes_from_mono(&vec![0.0; FFT_SIZE]);
        processor.push_stereo_bytes(&mut silence_bytes);
        let _ = processor.next_bands().unwrap();
        let silent_bands = processor.next_bands().unwrap().unwrap();
        assert!(silent_bands.iter().all(|&value| value == 0.0));
    }

    #[tokio::test]
    async fn serve_client_handles_invalid_handshake_and_closed_channel() {
        // Caso 1: cliente TCP que cierra sin hacer handshake WebSocket
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let (_tx, rx) = watch::channel(vec![0.0; BANDS]);

        let client = tokio::net::TcpStream::connect(addr).await.unwrap();
        drop(client);
        let (stream, _) = listener.accept().await.unwrap();
        serve_client(stream, rx).await;

        // Caso 2: cliente WebSocket válido cuyo canal de frecuencias se cierra
        let (tx, rx) = watch::channel(vec![0.0; BANDS]);
        let server = tokio::spawn(async move {
            let (stream, _) = listener.accept().await.unwrap();
            serve_client(stream, rx).await;
        });

        let (_ws, _) = tokio_tungstenite::connect_async(format!("ws://{addr}"))
            .await
            .unwrap();
        drop(tx);
        server.await.unwrap();
    }
}
