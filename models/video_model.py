import torch
import torchvision.transforms as T
import cv2
import numpy as np
import os
from torchvision.models import efficientnet_b0, EfficientNet_B0_Weights
import torch.nn as nn
import warnings
warnings.filterwarnings('ignore')

class FacialEmotionCNN(nn.Module):
    """Facial emotion recognition model based on EfficientNet-B0"""
    def __init__(self, num_classes=7):
        super().__init__()
        self.backbone = efficientnet_b0(weights=EfficientNet_B0_Weights.DEFAULT)
        in_features = self.backbone.classifier[1].in_features
        self.backbone.classifier = nn.Sequential(
            nn.Dropout(0.4),
            nn.Linear(in_features, num_classes)
        )
    
    def forward(self, x):
        return self.backbone(x)

def load_video_model():
    """Load facial emotion recognition model"""
    try:
        model = FacialEmotionCNN(num_classes=7)
        
        # Try to load pretrained weights
        weight_path = "weights/video_model_efficientnet.pt"
        if os.path.exists(weight_path):
            try:
                model.load_state_dict(torch.load(weight_path, map_location='cpu'))
                print(f"✓ Loaded video model weights from {weight_path}")
            except Exception as e:
                print(f"⚠ Could not load weights: {e}")
                print("Using pretrained EfficientNet-B0 backbone only")
        else:
            print(f"⚠ No pretrained weights at {weight_path}, using EfficientNet-B0 backbone")
        
        model.eval()
        return model
        
    except Exception as e:
        print(f"⚠ Error loading video model: {e}")
        return None

def detect_face(frame):
    """Detect face in frame using Haar Cascade"""
    try:
        # Load Haar Cascade for face detection
        face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))
        
        if len(faces) > 0:
            # Return largest face
            faces_sorted = sorted(faces, key=lambda x: x[2] * x[3], reverse=True)
            x, y, w, h = faces_sorted[0]
            return frame[y:y+h, x:x+w]
        return None
    except:
        return None

def run_video_analysis(model, video_path):
    """Run facial emotion analysis on video"""
    try:
        if model is None:
            return {"error": "Video model not loaded", "confidence": 0.0}
        
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            return {"error": "Could not open video file", "confidence": 0.0}
        
        # Emotion labels (FER2013 standard)
        emotion_labels = ['Angry', 'Disgust', 'Fear', 'Happy', 'Sad', 'Surprise', 'Neutral']
        
        transform = T.Compose([
            T.ToPILImage(),
            T.Resize((224, 224)),
            T.ToTensor(),
            T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
        ])
        
        frame_emotions = []
        faces_detected = 0
        total_frames = 0
        
        # Sample frames (every 5th frame to reduce computation)
        frame_skip = 5
        frame_count = 0
        
        while True:
            ret, frame = cap.read()
            if not ret:
                break
            
            frame_count += 1
            if frame_count % frame_skip != 0:
                continue
            
            total_frames += 1
            
            # Detect face
            face = detect_face(frame)
            if face is not None and face.size > 0:
                faces_detected += 1
                
                try:
                    # Preprocess face
                    face_tensor = transform(face).unsqueeze(0)
                    
                    # Get emotion prediction
                    with torch.no_grad():
                        output = model(face_tensor)
                        probs = torch.softmax(output, dim=1)[0].numpy()
                        frame_emotions.append(probs)
                except:
                    continue
        
        cap.release()
        
        # Check if any faces were detected
        if faces_detected == 0:
            return {
                "error": "No faces detected in video",
                "confidence": 0.0,
                "frames_analyzed": total_frames
            }
        
        # Aggregate emotions across frames
        if len(frame_emotions) == 0:
            return {
                "error": "Could not analyze facial emotions",
                "confidence": 0.0,
                "faces_detected": faces_detected,
                "frames_analyzed": total_frames
            }
        
        avg_emotions = np.mean(frame_emotions, axis=0)
        emotion_scores = {emotion_labels[i]: float(avg_emotions[i]) for i in range(len(emotion_labels))}
        
        # Compute mental health relevant scores
        negative_emotions = ['Angry', 'Fear', 'Sad']
        positive_emotions = ['Happy', 'Surprise']
        
        emotion_scores['Negative_Emotion'] = float(np.mean([avg_emotions[emotion_labels.index(e)] for e in negative_emotions]))
        emotion_scores['Positive_Emotion'] = float(np.mean([avg_emotions[emotion_labels.index(e)] for e in positive_emotions]))
        emotion_scores['Neutral'] = float(avg_emotions[emotion_labels.index('Neutral')])
        
        # Confidence based on face detection rate
        face_detection_rate = faces_detected / total_frames
        confidence = min(0.9, face_detection_rate * 1.2)
        emotion_scores['confidence'] = float(confidence)
        
        # Add metadata
        emotion_scores['faces_detected'] = faces_detected
        emotion_scores['frames_analyzed'] = total_frames
        
        return emotion_scores
        
    except Exception as e:
        return {"error": f"Video analysis failed: {str(e)}", "confidence": 0.0}
