import torch
import re
import numpy as np
from transformers import pipeline, AutoTokenizer, AutoModelForSequenceClassification
import warnings
warnings.filterwarnings('ignore')

def load_text_model():
    """Load text sentiment/emotion model optimized for mental health"""
    try:
        # Use a model better suited for emotion/sentiment analysis
        model_name = "distilbert-base-uncased-finetuned-sst-2-english"
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForSequenceClassification.from_pretrained(model_name)
        
        # Also load emotion classifier
        emotion_classifier = pipeline(
            "text-classification",
            model="j-hartmann/emotion-english-distilroberta-base",
            top_k=None
        )
        
        print("✓ Loaded text models successfully")
        return {
            "model": model,
            "tokenizer": tokenizer,
            "emotion_classifier": emotion_classifier
        }
    except Exception as e:
        print(f"⚠ Error loading text model: {e}")
        # Fallback to basic model
        tokenizer = AutoTokenizer.from_pretrained("distilbert-base-uncased")
        model = AutoModelForSequenceClassification.from_pretrained("distilbert-base-uncased")
        return {"model": model, "tokenizer": tokenizer, "emotion_classifier": None}

def extract_linguistic_features(text):
    """Extract linguistic markers associated with mental health"""
    features = {}
    
    # Normalize text
    text_lower = text.lower()
    words = re.findall(r'\b\w+\b', text_lower)
    
    if len(words) == 0:
        return features
    
    # 1. First-person pronoun usage (self-focus - depression marker)
    first_person = ['i', 'me', 'my', 'mine', 'myself']
    features['first_person_ratio'] = sum(1 for w in words if w in first_person) / len(words)
    
    # 2. Negative emotion words
    negative_words = ['sad', 'depressed', 'anxious', 'worried', 'stressed', 'hopeless', 
                      'tired', 'exhausted', 'overwhelmed', 'afraid', 'scared', 'alone',
                      'cry', 'crying', 'worthless', 'empty', 'numb', 'pain', 'hurt']
    features['negative_word_ratio'] = sum(1 for w in words if w in negative_words) / len(words)
    
    # 3. Absolute thinking (black/white)
    absolute_words = ['always', 'never', 'every', 'all', 'nothing', 'everyone', 'nobody', 'completely']
    features['absolute_thinking'] = sum(1 for w in words if w in absolute_words) / len(words)
    
    # 4. Sentence length (cognitive complexity)
    sentences = re.split(r'[.!?]+', text)
    avg_sentence_length = np.mean([len(s.split()) for s in sentences if s.strip()])
    features['avg_sentence_length'] = float(avg_sentence_length)
    
    return features

def run_text_analysis(model_dict, text):
    """Run comprehensive text analysis for mental health indicators"""
    try:
        if not text or len(text.strip()) < 3:
            return {"error": "Text too short for analysis", "confidence": 0.0}
        
        tokenizer = model_dict["tokenizer"]
        model = model_dict["model"]
        emotion_classifier = model_dict.get("emotion_classifier")
        
        results = {}
        
        # 1. Sentiment analysis
        inputs = tokenizer(text, return_tensors="pt", truncation=True, padding=True, max_length=512)
        with torch.no_grad():
            outputs = model(**inputs).logits
            probs = torch.softmax(outputs, dim=1).numpy()[0]
        
        # Map to mental health relevant labels
        results['Negative'] = float(probs[0])  # Negative sentiment
        results['Positive'] = float(probs[1])  # Positive sentiment
        
        # 2. Detailed emotion classification if available
        if emotion_classifier:
            try:
                emotions = emotion_classifier(text[:512])[0]  # Limit text length
                emotion_scores = {em['label']: em['score'] for em in emotions}
                
                # Map emotions to stress/anxiety/depression indicators
                results['Sadness'] = emotion_scores.get('sadness', 0.0)
                results['Fear'] = emotion_scores.get('fear', 0.0)
                results['Anger'] = emotion_scores.get('anger', 0.0)
                results['Joy'] = emotion_scores.get('joy', 0.0)
                
                # Compute overall distress score
                distress_emotions = ['sadness', 'fear', 'anger']
                results['Distress_Score'] = float(np.mean([emotion_scores.get(e, 0) for e in distress_emotions]))
            except:
                pass
        
        # 3. Linguistic features
        ling_features = extract_linguistic_features(text)
        results['linguistic_features'] = ling_features
        
        # 4. Confidence score based on text length and clarity
        word_count = len(text.split())
        if word_count < 5:
            confidence = 0.3
        elif word_count < 15:
            confidence = 0.6
        else:
            confidence = 0.85
        results['confidence'] = confidence
        
        return results
        
    except Exception as e:
        return {"error": f"Text analysis failed: {str(e)}", "confidence": 0.0}
