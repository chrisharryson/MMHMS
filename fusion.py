import numpy as np
import warnings
warnings.filterwarnings('ignore')

def extract_scores(text_out, audio_out, video_out):
    """
    Extract and normalize scores from each modality with error handling
    Returns: (text_score, audio_score, video_score, confidences, details)
    """
    details = {}
    
    # TEXT SCORE
    text_score = 0.5
    text_confidence = text_out.get('confidence', 0.5)
    
    if 'error' not in text_out:
        # Prioritize distress indicators
        if 'Distress_Score' in text_out:
            text_score = text_out['Distress_Score']
        elif 'Negative' in text_out:
            text_score = text_out['Negative']
        
        # Add linguistic markers
        ling = text_out.get('linguistic_features', {})
        if ling:
            # High first-person focus, negative words, absolute thinking = higher risk
            ling_score = (
                ling.get('first_person_ratio', 0) * 0.3 +
                ling.get('negative_word_ratio', 0) * 0.5 +
                ling.get('absolute_thinking', 0) * 0.2
            )
            text_score = (text_score * 0.7) + (ling_score * 0.3)
        
        details['text_details'] = {
            'negative_sentiment': text_out.get('Negative', 0),
            'distress_score': text_out.get('Distress_Score', 0),
            'linguistic_markers': ling
        }
    else:
        text_confidence = 0.0
        details['text_details'] = {'error': text_out.get('error')}
    
    # AUDIO SCORE
    audio_score = 0.5
    audio_confidence = audio_out.get('confidence', 0.5)
    
    if 'error' not in audio_out:
        # Combine stressed and anxious indicators
        stressed = audio_out.get('Stressed', 0)
        anxious = audio_out.get('Anxious', 0)
        audio_score = (stressed * 0.6 + anxious * 0.4)
        
        details['audio_details'] = {
            'stressed': stressed,
            'anxious': anxious,
            'calm': audio_out.get('Calm', 0),
            'acoustic_features': audio_out.get('acoustic_features', {})
        }
    else:
        audio_confidence = 0.0
        details['audio_details'] = {'error': audio_out.get('error')}
    
    # VIDEO SCORE
    video_score = 0.5
    video_confidence = video_out.get('confidence', 0.5)
    
    if 'error' not in video_out:
        # Use negative emotion aggregate if available
        if 'Negative_Emotion' in video_out:
            video_score = video_out['Negative_Emotion']
        else:
            # Calculate from individual emotions
            sad = video_out.get('Sad', 0)
            fear = video_out.get('Fear', 0)
            angry = video_out.get('Angry', 0)
            video_score = (sad * 0.5 + fear * 0.3 + angry * 0.2)
        
        details['video_details'] = {
            'negative_emotion': video_out.get('Negative_Emotion', 0),
            'positive_emotion': video_out.get('Positive_Emotion', 0),
            'neutral': video_out.get('Neutral', 0),
            'faces_detected': video_out.get('faces_detected', 0),
            'frames_analyzed': video_out.get('frames_analyzed', 0)
        }
    else:
        video_confidence = 0.0
        details['video_details'] = {'error': video_out.get('error')}
    
    # Clip scores to [0, 1]
    text_score = np.clip(text_score, 0, 1)
    audio_score = np.clip(audio_score, 0, 1)
    video_score = np.clip(video_score, 0, 1)
    
    confidences = {
        'text': text_confidence,
        'audio': audio_confidence,
        'video': video_confidence
    }
    
    return text_score, audio_score, video_score, confidences, details

def late_fusion(text_out, audio_out, video_out):
    """
    Intelligent multimodal fusion with confidence weighting
    Returns detailed prediction with reasoning
    """
    try:
        # Extract scores and confidences
        text_score, audio_score, video_score, confidences, details = extract_scores(
            text_out, audio_out, video_out
        )
        
        # Confidence-weighted fusion
        total_confidence = sum(confidences.values())
        
        if total_confidence < 0.1:
            return {
                'prediction': 'Unable to Analyze',
                'confidence': 0.0,
                'risk_score': 0.0,
                'message': 'Insufficient data from all modalities',
                'details': details
            }
        
        # Normalize confidence weights
        weights = {
            'text': confidences['text'] / total_confidence,
            'audio': confidences['audio'] / total_confidence,
            'video': confidences['video'] / total_confidence
        }
        
        # Compute weighted fusion score
        fusion_score = (
            text_score * weights['text'] +
            audio_score * weights['audio'] +
            video_score * weights['video']
        )
        
        # Overall confidence (average of available modalities)
        overall_confidence = total_confidence / 3.0
        
        # Risk level classification
        if fusion_score >= 0.70:
            prediction = "High Risk - Significant Distress Detected"
            risk_level = "HIGH"
            color = ""
        elif fusion_score >= 0.50:
            prediction = "Moderate Risk - Notable Stress Indicators"
            risk_level = "MODERATE"
            color = ""
        elif fusion_score >= 0.30:
            prediction = "Mild Concern - Some Stress Markers"
            risk_level = "MILD"
            color = ""
        else:
            prediction = "Low Risk - Relatively Stable"
            risk_level = "LOW"
            color = ""
        
        # Generate reasoning
        reasoning = []
        if weights['text'] > 0.2:
            reasoning.append(f"Text analysis shows {text_score:.1%} distress indicators")
        if weights['audio'] > 0.2:
            reasoning.append(f"Voice analysis indicates {audio_score:.1%} stress/anxiety markers")
        if weights['video'] > 0.2:
            reasoning.append(f"Facial expressions show {video_score:.1%} negative emotions")
        
        return {
            'prediction': prediction,
            'risk_level': risk_level,
            'risk_score': float(fusion_score),
            'confidence': float(overall_confidence),
            'individual_scores': {
                'text': float(text_score),
                'audio': float(audio_score),
                'video': float(video_score)
            },
            'modality_weights': weights,
            'reasoning': reasoning,
            'details': details
        }
        
    except Exception as e:
        return {
            'prediction': 'Analysis Error',
            'confidence': 0.0,
            'risk_score': 0.0,
            'message': f'Fusion failed: {str(e)}',
            'details': {}
        }
