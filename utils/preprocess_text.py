"""
Text preprocessing utilities for mental health analysis
"""
import re
import string

def clean_text(text):
    """Basic text cleaning"""
    # Remove URLs
    text = re.sub(r'http\S+|www\S+', '', text)
    # Remove extra whitespace
    text = ' '.join(text.split())
    return text.strip()

def extract_depression_markers(text):
    """
    Extract linguistic markers associated with depression
    Based on psychological research
    """
    text_lower = text.lower()
    words = re.findall(r'\b\w+\b', text_lower)
    
    if len(words) == 0:
        return {}
    
    markers = {}
    
    # 1. First-person singular pronouns (self-focus)
    first_person_singular = ['i', 'me', 'my', 'mine', 'myself']
    markers['first_person_singular'] = sum(1 for w in words if w in first_person_singular)
    markers['first_person_ratio'] = markers['first_person_singular'] / len(words)
    
    # 2. Negative emotion words
    negative_emotions = [
        'sad', 'depressed', 'depression', 'unhappy', 'miserable',
        'hopeless', 'helpless', 'worthless', 'useless', 'empty',
        'lonely', 'alone', 'isolated', 'abandoned',
        'tired', 'exhausted', 'drained', 'fatigued',
        'hurt', 'pain', 'ache', 'suffering',
        'cry', 'crying', 'tears', 'weep'
    ]
    markers['negative_emotion_count'] = sum(1 for w in words if w in negative_emotions)
    markers['negative_emotion_ratio'] = markers['negative_emotion_count'] / len(words)
    
    # 3. Anxiety markers
    anxiety_words = [
        'anxious', 'anxiety', 'worried', 'worry', 'nervous',
        'scared', 'afraid', 'fear', 'panic', 'terrified',
        'stress', 'stressed', 'overwhelmed', 'pressure'
    ]
    markers['anxiety_count'] = sum(1 for w in words if w in anxiety_words)
    markers['anxiety_ratio'] = markers['anxiety_count'] / len(words)
    
    # 4. Absolutist thinking (black-and-white)
    absolutist = ['always', 'never', 'nothing', 'everything', 'everyone', 'nobody', 'completely', 'totally']
    markers['absolutist_count'] = sum(1 for w in words if w in absolutist)
    markers['absolutist_ratio'] = markers['absolutist_count'] / len(words)
    
    # 5. Death/suicide ideation (use with caution)
    death_words = ['death', 'die', 'dying', 'dead', 'kill', 'suicide', 'end']
    markers['death_reference_count'] = sum(1 for w in words if w in death_words)
    markers['has_death_reference'] = markers['death_reference_count'] > 0
    
    return markers

def extract_linguistic_complexity(text):
    """
    Analyze linguistic complexity
    Reduced complexity can indicate cognitive impairment in depression
    """
    features = {}
    
    # Sentence count
    sentences = re.split(r'[.!?]+', text)
    sentences = [s.strip() for s in sentences if s.strip()]
    features['sentence_count'] = len(sentences)
    
    # Word count
    words = text.split()
    features['word_count'] = len(words)
    
    # Average sentence length
    if features['sentence_count'] > 0:
        features['avg_sentence_length'] = features['word_count'] / features['sentence_count']
    else:
        features['avg_sentence_length'] = 0
    
    # Unique word ratio (vocabulary diversity)
    unique_words = set(word.lower() for word in words if word.isalpha())
    if features['word_count'] > 0:
        features['unique_word_ratio'] = len(unique_words) / features['word_count']
    else:
        features['unique_word_ratio'] = 0
    
    # Punctuation ratio
    punctuation_count = sum(1 for char in text if char in string.punctuation)
    if len(text) > 0:
        features['punctuation_ratio'] = punctuation_count / len(text)
    else:
        features['punctuation_ratio'] = 0
    
    return features

def extract_temporal_references(text):
    """
    Analyze temporal focus
    Depression associated with past focus, anxiety with future
    """
    text_lower = text.lower()
    words = text_lower.split()
    
    if len(words) == 0:
        return {}
    
    past_words = ['was', 'were', 'had', 'did', 'yesterday', 'before', 'ago', 'past', 'previous']
    present_words = ['am', 'is', 'are', 'now', 'today', 'currently', 'present']
    future_words = ['will', 'shall', 'going', 'tomorrow', 'next', 'future', 'later', 'soon']
    
    past_count = sum(1 for w in words if w in past_words)
    present_count = sum(1 for w in words if w in present_words)
    future_count = sum(1 for w in words if w in future_words)
    
    return {
        'past_focus': past_count / len(words),
        'present_focus': present_count / len(words),
        'future_focus': future_count / len(words),
        'temporal_orientation': max([
            ('past', past_count),
            ('present', present_count),
            ('future', future_count)
        ], key=lambda x: x[1])[0]
    }
