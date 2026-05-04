export class SpeechEngine {
    constructor() {
        this.synth = window.speechSynthesis;
        this.utterance = null;
        this.config = {
            rate: 1.0,
            pitch: 1.0,
            volume: 1.0,
            voice: ''
        };
        this.voicesLoaded = false;
        this.pendingVoice = null;

        if (this.synth) {
            this.synth.onvoiceschanged = () => {
                this.voicesLoaded = true;
                if (this.pendingVoice && this.utterance) {
                    this.applyVoice(this.utterance, this.pendingVoice);
                    this.pendingVoice = null;
                }
            };
        }
    }

    setConfig(config) {
        this.config = { ...this.config, ...config };
    }

    applyVoice(utterance, voiceName) {
        if (!voiceName) return;

        const voices = this.synth.getVoices();
        const selectedVoice = voices.find(v => v.name === voiceName);
        if (selectedVoice) {
            utterance.voice = selectedVoice;
        }
    }

    speak(text) {
        this.stop();

        if (!this.synth) return;

        this.utterance = new SpeechSynthesisUtterance(text);
        this.utterance.rate = this.config.rate;
        this.utterance.pitch = this.config.pitch;
        this.utterance.volume = this.config.volume;

        if (this.config.voice) {
            if (this.voicesLoaded || this.synth.getVoices().length > 0) {
                this.applyVoice(this.utterance, this.config.voice);
            } else {
                this.pendingVoice = this.config.voice;
            }
        } else {
            const voices = this.synth.getVoices();
            const zhVoice = voices.find(v => v.lang.includes('zh'));
            if (zhVoice) {
                this.utterance.voice = zhVoice;
            }
        }

        this.synth.speak(this.utterance);
    }
    
    stop() {
        if (this.synth) {
            this.synth.cancel();
        }
    }
    
    pause() {
        if (this.synth) {
            this.synth.pause();
        }
    }
    
    resume() {
        if (this.synth) {
            this.synth.resume();
        }
    }
    
    setRate(rate) {
        this.config.rate = rate;
    }
}