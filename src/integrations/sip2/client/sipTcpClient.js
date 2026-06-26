import net from "net";
import { fileLog } from "../../../common/logging/selfserviceFileLog.js";
import { redactSensitiveText } from "../../../common/logging/redactSensitive.js";
import { appendChecksum, hasResponseChecksum, verifyChecksum } from "../utils/checksum.js";
import { SequenceManager } from "../utils/sequence.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class SipTcpClient {
  constructor(config) {
    this.config = config;
    this.socket = null;
    this.connected = false;
    this.reconnectAttempts = 0;
    this.sequenceManager = new SequenceManager();
    this.lastMessage = "";
    this.sessionOpen = false;
  }

  async connect() {
    if (this.connected && this.socket) {
      return;
    }

    const host = this.config.host;
    const port = this.config.port;

    await new Promise((resolve, reject) => {
      const socket = new net.Socket();
      socket.setTimeout(this.config.timeout_ms);

      socket.once("error", (error) => {
        void fileLog.writeError(`SIP connect error ${host}:${port}: ${error.message}`, {
          stack: error.stack
        });
        reject(error);
      });

      void fileLog.beginTransportSession("SIP host", host, port);

      socket.connect(port, host, () => {
        this.socket = socket;
        this.connected = true;
        this.sessionOpen = true;
        this.reconnectAttempts = 0;
        void fileLog.logTransportConnected("SIP host", host, port);
        socket.on("close", () => {
          this.connected = false;
        });
        socket.on("error", () => {
          this.connected = false;
        });
        resolve();
      });
    });
  }

  async reconnect() {
    this.connected = false;
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
    while (this.reconnectAttempts < this.config.retry_limit) {
      this.reconnectAttempts += 1;
      try {
        await this.connect();
        return;
      } catch {
        await sleep(500 * this.reconnectAttempts);
      }
    }
    throw new Error("SIP reconnect failed");
  }

  formatOutgoing(message) {
    const seq = this.sequenceManager.next();
    let payload = `${message}AZ${seq}`;
    if (this.config.checksum_enabled) {
      payload = appendChecksum(payload);
    }
    return payload;
  }

  async send(message) {
    await this.connect();
    const formatted = this.formatOutgoing(message);
    this.lastMessage = formatted;

    let attempts = 0;
    while (attempts <= this.config.retry_limit) {
      attempts += 1;
      try {
        void fileLog.writeSent(redactSensitiveText(formatted));
        const response = await this.sendOnce(formatted);
        void fileLog.writeReceived(redactSensitiveText(response));
        if (this.config.checksum_enabled && hasResponseChecksum(response) && !verifyChecksum(response)) {
          throw new Error(
            "Checksum validation failed. Disable sipChecksumEnabled in business settings if your SIP server does not use checksum."
          );
        }
        return response;
      } catch (error) {
        void fileLog.writeError(`SIP send error: ${error.message}`, { stack: error.stack });
        if (attempts > this.config.retry_limit) {
          throw error;
        }
        await this.reconnect();
      }
    }
    throw new Error("SIP send failed");
  }

  async sendOnce(payload) {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error("Socket not connected"));
        return;
      }

      const timeoutHandle = setTimeout(() => {
        cleanup();
        reject(new Error("SIP request timeout"));
      }, this.config.timeout_ms);

      const onData = (buffer) => {
        cleanup();
        resolve(buffer.toString());
      };
      const onError = (error) => {
        cleanup();
        reject(error);
      };
      const onClose = () => {
        cleanup();
        reject(new Error("SIP socket closed"));
      };

      const cleanup = () => {
        clearTimeout(timeoutHandle);
        this.socket.off("data", onData);
        this.socket.off("error", onError);
        this.socket.off("close", onClose);
      };

      this.socket.on("data", onData);
      this.socket.on("error", onError);
      this.socket.on("close", onClose);
      this.socket.write(`${payload}\r`);
    });
  }

  async close() {
    if (this.socket) {
      this.socket.end();
      this.socket.destroy();
      this.socket = null;
    }
    if (this.sessionOpen) {
      await fileLog.endTransportSession("SIP host");
      this.sessionOpen = false;
    }
    this.connected = false;
  }
}
