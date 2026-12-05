import numpy as np
from scipy.signal import butter, coherence, detrend, sosfiltfilt

from ..config import SETTINGS


def interpolate_missing(values):
    values = np.asarray(values, dtype=np.float64)

    for channel in range(values.shape[1]):
        signal = values[:, channel]
        missing = np.isnan(signal)

        if missing.all():
            return None

        if missing.any():
            signal[missing] = np.interp(
                np.flatnonzero(missing),
                np.flatnonzero(~missing),
                signal[~missing],
            )
            values[:, channel] = signal

    return values


def pos_signal(rgb, fps):
    length = len(rgb)
    window = max(8, int(1.6 * fps))
    output = np.zeros(length, dtype=np.float64)

    if length < window:
        return output

    for start in range(length - window + 1):
        block = rgb[start : start + window]
        channel_means = block.mean(axis=0)
        channel_means[channel_means == 0] = 1e-9

        normalised = block / channel_means
        projection_1 = normalised[:, 1] - normalised[:, 2]
        projection_2 = normalised[:, 1] + normalised[:, 2] - 2 * normalised[:, 0]

        denominator = projection_2.std()
        alpha = projection_1.std() / denominator if denominator > 1e-9 else 0.0

        pulse = projection_1 + alpha * projection_2
        pulse -= pulse.mean()
        output[start : start + window] += pulse

    return output


def bandpass(signal, fps):
    nyquist = fps / 2.0
    high_hz = min(SETTINGS.rppg_high_hz, nyquist * 0.95)

    if SETTINGS.rppg_low_hz >= high_hz:
        return np.zeros_like(signal)

    sections = butter(
        4,
        [SETTINGS.rppg_low_hz / nyquist, high_hz / nyquist],
        btype="bandpass",
        output="sos",
    )
    return sosfiltfilt(sections, detrend(signal))


def estimate_heart_rate(signal, fps):
    if len(signal) < int(4 * fps):
        return None, None

    frequencies = np.fft.rfftfreq(len(signal), d=1.0 / fps)
    power = np.abs(np.fft.rfft(signal * np.hanning(len(signal)))) ** 2

    valid = (frequencies >= SETTINGS.rppg_low_hz) & (
        frequencies <= SETTINGS.rppg_high_hz
    )
    if not np.any(valid):
        return None, None

    valid_indices = np.flatnonzero(valid)
    peak_index = valid_indices[np.argmax(power[valid])]
    peak_hz = frequencies[peak_index]

    near_peak = np.abs(frequencies - peak_hz) <= 0.20
    signal_power = power[near_peak & valid].sum()
    noise_power = max(power[valid].sum() - signal_power, 1e-12)
    snr_db = 10 * np.log10(max(signal_power, 1e-12) / noise_power)

    return float(peak_hz * 60), float(snr_db)


def calculate_coherence(waveforms, fps):
    names = list(waveforms)
    scores = []

    for first in range(len(names)):
        for second in range(first + 1, len(names)):
            a = waveforms[names[first]]
            b = waveforms[names[second]]
            segment_length = min(len(a), max(64, int(8 * fps)))
            frequencies, coherence_values = coherence(
                a, b, fs=fps, nperseg=segment_length
            )
            valid = (frequencies >= SETTINGS.rppg_low_hz) & (
                frequencies <= SETTINGS.rppg_high_hz
            )
            if np.any(valid):
                scores.append(float(coherence_values[valid].mean()))

    return float(np.mean(scores)) if scores else 0.0


def compute_window_bpm_std(waveforms, fps, window_sec=5.0, step_sec=2.0):
    """Computes heart-rate stability across overlapping 5-second windows."""
    if not waveforms:
        return 10.0

    win_len = int(window_sec * fps)
    step_len = max(1, int(step_sec * fps))
    bpms = []

    for waveform in waveforms.values():
        if len(waveform) < win_len:
            continue
        for start in range(0, len(waveform) - win_len + 1, step_len):
            bpm, _ = estimate_heart_rate(waveform[start : start + win_len], fps)
            if bpm is not None:
                bpms.append(bpm)

    if len(bpms) < 2:
        return 10.0
    return float(np.std(bpms))
