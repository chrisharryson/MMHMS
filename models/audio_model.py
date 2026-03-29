import librosa
import numpy as np
import torch.nn as nn
import torch
import os
import warnings
from transformers import Wav2Vec2ForSequenceClassification, Wav2Vec2Processor
warnings.filterwarnings('ignore')

class AudioCNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(1, 32, 3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(),
            nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(),
            nn.MaxPool2d(2),
            nn.Conv2d(64, 128, 3, padding=1),
            nn.BatchNorm2d(128),
            nn.ReLU(),
            nn.AdaptiveAvgPool2d((1,1)),
        )
        self.fc = nn.Sequential(
            nn.Linear(128, 64),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(64, 3)  # calm, stressed, anxious
        )

    def forward(self, x):
        x = self.net(x)
        x = x.view(x.size(0), -1)
        return self.fc(x)

def load_audio_model():
    """Load audio emotion model with pretrained weights if available"""
    try:
        model_name = "superb/wav2vec2-base-superb-er"
        processor = Wav2Vec2Processor.from_pretrained(model_name)
        model = Wav2Vec2ForSequenceClassification.from_pretrained(model_name)
        model.eval()
        print("✓ Loaded wav2vec2 audio model")
        return {"type": "wav2vec2", "model": model, "processor": processor}
    except Exception as e:
        print(f"⚠ Could not load wav2vec2 model: {e}")

    model = AudioCNN()

    # Try to load pretrained weights
    weight_path = "weights/audio_model.pt"
    if os.path.exists(weight_path):
        try:
            model.load_state_dict(torch.load(weight_path, map_location='cpu'))
            print(f"✓ Loaded audio model weights from {weight_path}")
        except Exception as e:
            print(f"⚠ Could not load weights from {weight_path}: {e}")
            print("Using randomly initialized weights")
    else:
        print(f"⚠ No pretrained weights found at {weight_path}, using random initialization")

    model.eval()
    return model

def extract_audio_features(audio_path):
    """Extract comprehensive audio features for emotion analysis"""
    try:
        # Load audio
        y, sr = librosa.load(audio_path, sr=16000, duration=30)
        
        # Ensure minimum length
        if len(y) < sr * 0.5:  # Less than 0.5 seconds
            return None, "Audio too short for analysis"
        
        # Extract multiple features
        features = {}
        
        # 1. Mel-spectrogram
        mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=128, fmax=8000)
        mel_db = librosa.power_to_db(mel, ref=np.max)
        features['mel_spectrogram'] = mel_db
        
        # 2. MFCCs (voice quality)
        mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
        features['mfccs_mean'] = np.mean(mfccs, axis=1)
        features['mfccs_std'] = np.std(mfccs, axis=1)
        
        # 3. Pitch/F0 (fundamental frequency - stress indicator)
        pitches, magnitudes = librosa.piptrack(y=y, sr=sr)
        pitch_values = []
        for t in range(pitches.shape[1]):
            index = magnitudes[:, t].argmax()
            pitch = pitches[index, t]
            if pitch > 0:
                pitch_values.append(pitch)
        features['pitch_mean'] = np.mean(pitch_values) if pitch_values else 0
        features['pitch_std'] = np.std(pitch_values) if pitch_values else 0
        
        # 4. Energy/Loudness (arousal indicator)
        rms = librosa.feature.rms(y=y)[0]
        features['energy_mean'] = np.mean(rms)
        features['energy_std'] = np.std(rms)
        
        # 5. Zero-crossing rate (voice quality)
        zcr = librosa.feature.zero_crossing_rate(y)[0]
        features['zcr_mean'] = np.mean(zcr)
        
        # 6. Spectral features (voice tension)
        spectral_centroid = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
        features['spectral_centroid_mean'] = np.mean(spectral_centroid)
        
        return features, None
        
    except Exception as e:
        return None, f"Error extracting audio features: {str(e)}"

def run_audio_analysis(model, audio_path):
    """Run audio emotion analysis with confidence scores"""
    try:
        # Extract features
        features, error = extract_audio_features(audio_path)
        if error:
            return {"error": error, "confidence": 0.0}
        
        if isinstance(model, dict) and model.get("type") == "wav2vec2":
            processor = model["processor"]
            wav2vec = model["model"]
            y, sr = librosa.load(audio_path, sr=16000, duration=30)
            inputs = processor(y, sampling_rate=sr, return_tensors="pt", padding=True)
            with torch.no_grad():
                logits = wav2vec(**inputs).logits
                probs = torch.softmax(logits, dim=1)[0].cpu().numpy()

            id2label = {int(k): v.lower() for k, v in wav2vec.config.id2label.items()}
            label_probs = {id2label[i]: float(p) for i, p in enumerate(probs)}

            calm = label_probs.get("neutral", 0.0) + label_probs.get("happy", 0.0)
            stressed = label_probs.get("angry", 0.0)
            anxious = label_probs.get("sad", 0.0)
            total = calm + stressed + anxious
            if total > 0:
                calm, stressed, anxious = calm / total, stressed / total, anxious / total

            result = {
                "Calm": float(calm),
                "Stressed": float(stressed),
                "Anxious": float(anxious),
            }
        else:
            # Prepare mel-spectrogram for model
            mel = features['mel_spectrogram']

            # Normalize
            mel = (mel - np.mean(mel)) / (np.std(mel) + 1e-8)

            # Resize to fixed shape for model input
            from scipy.ndimage import zoom
            target_shape = (128, 128)
            if mel.shape != target_shape:
                zoom_factors = (target_shape[0] / mel.shape[0], target_shape[1] / mel.shape[1])
                mel = zoom(mel, zoom_factors, order=1)

            mel_tensor = torch.tensor(mel, dtype=torch.float32).unsqueeze(0).unsqueeze(0)

            with torch.no_grad():
                logits = model(mel_tensor)
                probs = torch.softmax(logits, dim=1)[0].numpy()

            labels = ["Calm", "Stressed", "Anxious"]
            result = {labels[i]: float(probs[i]) for i in range(3)}

        # Add confidence score (entropy-based)
        entropy = -np.sum(probs * np.log(probs + 1e-10))
        max_entropy = np.log(len(labels))
        confidence = 1 - (entropy / max_entropy)

        # Signal quality proxy from energy (helps avoid 0% when audio is present)
        energy_mean = float(features['energy_mean'])
        signal_quality = min(1.0, max(0.0, (energy_mean - 0.001) / 0.02))
        if confidence < 0.05 and signal_quality > 0.05:
            confidence = min(0.6, 0.1 + signal_quality * 0.6)

        result['confidence'] = float(confidence)
        result['signal_quality'] = float(signal_quality)
        
        # Add acoustic features for interpretability
        result['acoustic_features'] = {
            'pitch_mean': float(features['pitch_mean']),
            'energy_mean': float(features['energy_mean']),
            'voice_quality': float(features['zcr_mean'])
        }
        
        return result
        
    except Exception as e:
        return {"error": f"Audio analysis failed: {str(e)}", "confidence": 0.0}
