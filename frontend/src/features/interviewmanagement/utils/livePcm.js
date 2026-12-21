class InterviewPcm extends AudioWorkletProcessor {
    constructor() {
        super();
        this.data = new Int16Array(1600);
        this.size = 0;
        this.port.onmessage = () => {
            if (this.size) this.port.postMessage(this.data.slice(0, this.size));
            this.port.postMessage(null);
            this.closed = true;
        };
    }
    process(inputs) {
        if (this.closed) return false;
        const samples = inputs[0]?.[0];
        if (samples) for (const value of samples) {
            this.data[this.size++] = Math.max(-32768, Math.min(32767, value * 32768));
            if (this.size === this.data.length) {
                this.port.postMessage(this.data);
                this.size = 0;
            }
        }
        return true;
    }
}

registerProcessor("interview-pcm", InterviewPcm);
