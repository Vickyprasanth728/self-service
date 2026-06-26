export class SequenceManager {
  constructor() {
    this.sequence = 0;
  }

  next() {
    const current = this.sequence;
    this.sequence = (this.sequence + 1) % 10;
    return String(current);
  }

  extract(rawMessage) {
    const normalized = rawMessage.replace(/\r|\n/g, "");
    const azIndex = normalized.lastIndexOf("AZ");
    if (azIndex === -1 || azIndex + 3 > normalized.length) {
      return null;
    }
    return normalized[azIndex + 2];
  }
}
