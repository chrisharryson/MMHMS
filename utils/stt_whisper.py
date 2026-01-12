from faster_whisper import WhisperModel

# Load model once at module level
model = WhisperModel("tiny")

def speech_to_text(audio_path):
    """
    Transcribe audio file to text using Whisper.
    
    Args:
        audio_path (str): Path to the audio file
        
    Returns:
        str: Transcribed text
    """
    segments, info = model.transcribe(audio_path)
    text = " ".join([seg.text for seg in segments])
    return text
