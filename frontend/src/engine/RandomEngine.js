export class RandomEngine {
    constructor() {
        this.seed = null;
        this.mt = null;
        this.index = 0;
    }
    
    setSeed(seed) {
        this.seed = seed;
        this.mt = this.createMT(seed);
        this.index = 0;
    }
    
    generateSeed() {
        return Math.floor(Math.random() * 2147483647);
    }
    
    createMT(seed) {
        const mt = new Array(624);
        mt[0] = seed;
        for (let i = 1; i < 624; i++) {
            mt[i] = (1812433253 * (mt[i-1] ^ (mt[i-1] >>> 30)) + i) >>> 0;
        }
        return mt;
    }
    
    random() {
        if (!this.mt) {
            return Math.random();
        }
        
        let y;
        const { mt } = this;
        const N = 624;
        const M = 397;
        
        if (this.index >= N) {
            for (let i = 0; i < N - M; i++) {
                y = (mt[i] & 0x80000000) | (mt[i+1] & 0x7fffffff);
                mt[i] = mt[i + M] ^ (y >>> 1) ^ ((y & 1) * 0x9908b9df);
            }
            for (let i = N - M; i < N - 1; i++) {
                y = (mt[i] & 0x80000000) | (mt[i+1] & 0x7fffffff);
                mt[i] = mt[i + M - N] ^ (y >>> 1) ^ ((y & 1) * 0x9908b9df);
            }
            y = (mt[N-1] & 0x80000000) | (mt[0] & 0x7fffffff);
            mt[N-1] = mt[M-1] ^ (y >>> 1) ^ ((y & 1) * 0x9908b9df);
            this.index = 0;
        }
        
        y = mt[this.index++];
        y ^= (y >>> 11);
        y ^= (y << 7) & 0x9d2c5680;
        y ^= (y << 15) & 0xefc60000;
        y ^= (y >>> 18);
        
        return (y >>> 0) / 4294967296;
    }
    
    weightedRandom(results) {
        const total = results.reduce((sum, r) => sum + r.weight, 0);
        const random = this.random() * total;
        
        let sum = 0;
        for (const result of results) {
            sum += result.weight;
            if (random < sum) {
                return result;
            }
        }
        return results[results.length - 1];
    }
    
    range(min, max) {
        return Math.floor(this.random() * (max - min + 1)) + min;
    }
    
    variance(base, variance) {
        return base + Math.floor(this.random() * (variance * 2 + 1)) - variance;
    }
    
    parseValue(value) {
        if (typeof value === 'number') {
            return value;
        }
        if (typeof value === 'object') {
            if (value.min !== undefined && value.max !== undefined) {
                return this.range(value.min, value.max);
            }
            if (value.base !== undefined) {
                return this.variance(value.base, value.variance || 0);
            }
        }
        return 0;
    }
}