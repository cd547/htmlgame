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
        this.voicesLoadPromise = null;
        this.loadVoices();
    }

    loadVoices() {
        if (this.synth) {
            if (this.synth.getVoices().length > 0) {
                this.voicesLoaded = true;
                return Promise.resolve();
            }

            this.voicesLoadPromise = new Promise((resolve) => {
                const handler = () => {
                    this.voicesLoaded = true;
                    this.synth.onvoiceschanged = null;
                    resolve();
                };
                this.synth.onvoiceschanged = handler;
            });

            return this.voicesLoadPromise;
        }
        return Promise.resolve();
    }

    setConfig(config) {
        this.config = { ...this.config, ...config };
    }

    getVoice(voiceName) {
        if (!voiceName) return null;
        const voices = this.synth.getVoices();
        return voices.find(v => v.name === voiceName) || null;
    }

    async speak(text) {
        this.stop();

        if (!this.synth || !text) return;

        if (!this.voicesLoaded && this.voicesLoadPromise) {
            await this.voicesLoadPromise;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = this.config.rate;
        utterance.pitch = this.config.pitch;
        utterance.volume = this.config.volume;

        if (this.config.voice) {
            const voice = this.getVoice(this.config.voice);
            if (voice) {
                utterance.voice = voice;
            }
        }

        if (!utterance.voice) {
            const voices = this.synth.getVoices();
            const zhVoice = voices.find(v => v.lang.includes('zh'));
            if (zhVoice) {
                utterance.voice = zhVoice;
            }
        }

        this.synth.speak(utterance);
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