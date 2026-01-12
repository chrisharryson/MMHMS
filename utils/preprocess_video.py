"""
Video/facial preprocessing utilities for mental health analysis
"""
import cv2
import numpy as np

def extract_frames(video_path, frame_skip=5, max_frames=100):
    """
    Extract frames from video with sampling
    Returns list of frames
    """
    cap = cv2.VideoCapture(video_path)
    frames = []
    frame_count = 0
    
    while len(frames) < max_frames:
        ret, frame = cap.read()
        if not ret:
            break
        
        if frame_count % frame_skip == 0:
            frames.append(frame)
        
        frame_count += 1
    
    cap.release()
    return frames, frame_count

def detect_faces_in_frames(frames):
    """
    Detect faces in multiple frames
    Returns list of face regions and detection metadata
    """
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    
    faces_data = []
    for frame in frames:
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))
        
        if len(faces) > 0:
            # Get largest face
            largest_face = max(faces, key=lambda f: f[2] * f[3])
            x, y, w, h = largest_face
            face_img = frame[y:y+h, x:x+w]
            faces_data.append({
                'image': face_img,
                'bbox': (x, y, w, h),
                'confidence': w * h  # Area as proxy for confidence
            })
    
    return faces_data

def extract_facial_landmarks(face_image):
    """
    Extract facial landmark points
    Useful for micro-expression analysis
    """
    # Note: This is a placeholder. For production, use dlib or MediaPipe
    # For now, return basic geometric features
    h, w = face_image.shape[:2]
    
    return {
        'face_width': w,
        'face_height': h,
        'aspect_ratio': w / h if h > 0 else 0,
        'face_area': w * h
    }

def analyze_eye_region(face_image):
    """
    Analyze eye region for indicators like gaze, blink rate
    Reduced eye contact and blink patterns can indicate depression
    """
    eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye.xml')
    
    gray = cv2.cvtColor(face_image, cv2.COLOR_BGR2GRAY)
    eyes = eye_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5)
    
    features = {
        'eyes_detected': len(eyes),
        'eye_regions': []
    }
    
    for (x, y, w, h) in eyes:
        eye_region = gray[y:y+h, x:x+w]
        # Compute eye openness (brightness as proxy)
        eye_brightness = np.mean(eye_region)
        features['eye_regions'].append({
            'brightness': float(eye_brightness),
            'size': w * h
        })
    
    return features

def compute_facial_symmetry(face_image):
    """
    Compute facial symmetry
    Asymmetry can indicate emotional distress
    """
    h, w = face_image.shape[:2]
    
    # Split face vertically
    left_half = face_image[:, :w//2]
    right_half = face_image[:, w//2:]
    right_half_flipped = cv2.flip(right_half, 1)
    
    # Resize to match if needed
    if left_half.shape[1] != right_half_flipped.shape[1]:
        min_width = min(left_half.shape[1], right_half_flipped.shape[1])
        left_half = left_half[:, :min_width]
        right_half_flipped = right_half_flipped[:, :min_width]
    
    # Compute difference
    diff = cv2.absdiff(left_half, right_half_flipped)
    symmetry_score = 1 - (np.mean(diff) / 255.0)
    
    return {
        'symmetry_score': float(symmetry_score),
        'asymmetry_level': 'low' if symmetry_score > 0.8 else 'high'
    }

def preprocess_face_for_model(face_image, target_size=(224, 224)):
    """
    Preprocess face image for deep learning model
    - Resize
    - Normalize
    - Convert to grayscale if needed
    """
    # Resize
    face_resized = cv2.resize(face_image, target_size)
    
    # Normalize pixel values
    face_normalized = face_resized.astype(np.float32) / 255.0
    
    # Histogram equalization for better contrast
    if len(face_normalized.shape) == 3:
        face_gray = cv2.cvtColor((face_normalized * 255).astype(np.uint8), cv2.COLOR_BGR2GRAY)
        face_eq = cv2.equalizeHist(face_gray)
        face_normalized = face_eq.astype(np.float32) / 255.0
    
    return face_normalized

def compute_head_pose_indicators(face_bbox, frame_shape):
    """
    Estimate head pose from bounding box
    Downward gaze/head pose can indicate depression
    """
    x, y, w, h = face_bbox
    frame_h, frame_w = frame_shape[:2]
    
    # Position relative to frame center
    face_center_x = x + w/2
    face_center_y = y + h/2
    frame_center_x = frame_w / 2
    frame_center_y = frame_h / 2
    
    # Deviation from center
    horizontal_dev = (face_center_x - frame_center_x) / frame_w
    vertical_dev = (face_center_y - frame_center_y) / frame_h
    
    return {
        'horizontal_deviation': float(horizontal_dev),
        'vertical_deviation': float(vertical_dev),
        'looking_down': vertical_dev > 0.1,
        'looking_up': vertical_dev < -0.1,
        'looking_left': horizontal_dev < -0.1,
        'looking_right': horizontal_dev > 0.1
    }
