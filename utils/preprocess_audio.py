"""
Audio preprocessing utilities for mental health analysis
"""
import librosa
import numpy as np

def load_and_normalize_audio(audio_path, sr=16000, duration=None):
    """Load audio file and normalize"""
    y, sr = librosa.load(audio_path, sr=sr, duration=duration)
    # Normalize amplitude
    y = librosa.util.normalize(y)
    return y, sr

def extract_prosodic_features(y, sr):
    """
    Extract prosodic features (pitch, energy, rhythm)
    Useful for detecting stress and emotional state
    """
    features = {}
    
    # Pitch (F0) extraction
    pitches, magnitudes = librosa.piptrack(y=y, sr=sr)
    pitch_values = []
    for t in range(pitches.shape[1]):
        index = magnitudes[:, t].argmax()
        pitch = pitches[index, t]
        if pitch > 0:
            pitch_values.append(pitch)
    
    if pitch_values:
        features['pitch_mean'] = np.mean(pitch_values)
        features['pitch_std'] = np.std(pitch_values)
        features['pitch_range'] = np.max(pitch_values) - np.min(pitch_values)
    else:
        features['pitch_mean'] = 0
        features['pitch_std'] = 0
        features['pitch_range'] = 0
    
    # Energy/Loudness (RMS)
    rms = librosa.feature.rms(y=y)[0]
    features['energy_mean'] = np.mean(rms)
    features['energy_std'] = np.std(rms)
    features['energy_range'] = np.max(rms) - np.min(rms)
    
    # Tempo (speaking rate)
    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    features['tempo'] = tempo
    
    return features

def extract_voice_quality_features(y, sr):
    """
    Extract voice quality indicators
    Helpful for detecting vocal tension and emotional state
    """
    features = {}
    
    # Zero-crossing rate (voice quality indicator)
    zcr = librosa.feature.zero_crossing_rate(y)[0]
    features['zcr_mean'] = np.mean(zcr)
    features['zcr_std'] = np.std(zcr)
    
    # Spectral features
    spectral_centroids = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
    features['spectral_centroid_mean'] = np.mean(spectral_centroids)
    features['spectral_centroid_std'] = np.std(spectral_centroids)
    
    spectral_rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr)[0]
    features['spectral_rolloff_mean'] = np.mean(spectral_rolloff)
    
    return features

def compute_mfcc_statistics(y, sr, n_mfcc=13):
    """
    Compute MFCC statistics
    Standard features for voice/speech analysis
    """
    mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=n_mfcc)
    
    return {
        'mfcc_mean': np.mean(mfccs, axis=1),
        'mfcc_std': np.std(mfccs, axis=1),
        'mfcc_min': np.min(mfccs, axis=1),
        'mfcc_max': np.max(mfccs, axis=1)
    }

def detect_silence_ratio(y, sr, threshold=0.01):
    """
    Detect silence/pause patterns
    Increased pauses can indicate depression
    """
    intervals = librosa.effects.split(y, top_db=20)
    total_duration = len(y) / sr
    
    if len(intervals) == 0:
        return 1.0  # All silence
    
    speech_duration = sum((end - start) / sr for start, end in intervals)
    silence_ratio = 1 - (speech_duration / total_duration)
    
    return silence_ratio
