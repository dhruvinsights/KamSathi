from kamsathi_agent.safety import detect_emergency, detect_language


def test_safety_detectors():
    assert detect_emergency("bhai aag lag gayi line pe")
    assert detect_emergency("मशीन से धुआं निकल रहा है")
    assert not detect_emergency("machine band ho gayi")
    assert detect_language("मेरी मशीन बंद है") == "hi"
    assert detect_language("Can I move to another machine?") == "en"
    assert detect_language("bhai line 2 phir se band ho gayi hai") == "hinglish"
