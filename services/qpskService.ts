// QPSK Modulation/Demodulation Service
// Optimized for compact file size using 16kHz sample rate and GZIP compression.

// OPTIMIZED CONFIGURATION
// Sample Rate: 16000 Hz (Standard wideband audio, efficient storage)
// Carrier Freq: 4000 Hz (Perfectly orthogonal at 4 samples per cycle)
// Samples Per Symbol: 4 (Theoretical minimum for robust digital logic)
// Expansion Ratio: 1 Byte Input -> ~32 Bytes Audio (Previously ~80 Bytes)
const SAMPLE_RATE = 16000;
const CARRIER_FREQ = 4000;
const SAMPLES_PER_SYMBOL = 4;

// Helper: Compress data using native GZIP
const compressData = async (data: Uint8Array): Promise<Uint8Array> => {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

// Helper: Decompress data using native GZIP
const decompressData = async (data: Uint8Array): Promise<Uint8Array> => {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

// Helper to convert string to byte array
const stringToBytes = (str: string): Uint8Array => {
  const encoder = new TextEncoder();
  return encoder.encode(str);
};

// Helper to convert byte array to string
const bytesToString = (bytes: Uint8Array): string => {
  const decoder = new TextDecoder();
  return decoder.decode(bytes);
};

// WAV Header generation
const createWavHeader = (dataLength: number, sampleRate: number): ArrayBuffer => {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true); // File size
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, 1, true); // NumChannels (1 for Mono)
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, sampleRate * 2, true); // ByteRate (SampleRate * NumChannels * BitsPerSample/8)
  view.setUint16(32, 2, true); // BlockAlign (NumChannels * BitsPerSample/8)
  view.setUint16(34, 16, true); // BitsPerSample

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true); // Subchunk2Size

  return buffer;
};

const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

// Encode File to QPSK Audio
export const encodeFileToAudio = async (
  file: File,
  onProgress: (percent: number) => void
): Promise<Blob> => {
  const arrayBuffer = await file.arrayBuffer();
  const rawFileData = new Uint8Array(arrayBuffer);

  // 1. Compress the file data first
  const compressedFileData = await compressData(rawFileData);

  // Prepare Metadata
  // We store original size to check later, but payload is compressed
  const metadata = JSON.stringify({
    name: file.name,
    type: file.type,
    origSize: file.size,
    comp: true // Flag to indicate compression
  });
  const metadataBytes = stringToBytes(metadata);
  const metadataLength = metadataBytes.length;

  // Header: 4 bytes for metadata length
  const header = new Uint8Array(4);
  new DataView(header.buffer).setUint32(0, metadataLength, true); // Little endian

  // Combine: [Header Length (4)][Metadata][Compressed File Data]
  const combinedData = new Uint8Array(4 + metadataBytes.length + compressedFileData.length);
  combinedData.set(header, 0);
  combinedData.set(metadataBytes, 4);
  combinedData.set(compressedFileData, 4 + metadataBytes.length);

  // QPSK Modulation Setup
  // 1 byte = 8 bits = 4 symbols.
  const totalSymbols = combinedData.length * 4;
  const totalSamples = totalSymbols * SAMPLES_PER_SYMBOL;
  
  const pcmData = new Int16Array(totalSamples);

  // Phase mapping (Gray code optimized for 4 samples/symbol)
  // At 4 samples per cycle:
  // 00 -> 45deg
  // 01 -> 135deg
  // 10 -> 225deg
  // 11 -> 315deg
  const phases = [
    Math.PI * 0.25,
    Math.PI * 0.75,
    Math.PI * 1.25,
    Math.PI * 1.75
  ];

  let sampleIndex = 0;
  const twoPi = Math.PI * 2;
  const omega = (twoPi * CARRIER_FREQ) / SAMPLE_RATE;

  for (let i = 0; i < combinedData.length; i++) {
    const byte = combinedData[i];
    
    // Process 4 symbols (2 bits each) per byte
    for (let s = 0; s < 4; s++) {
      // Extract 2 bits. From MSB to LSB.
      const shift = 6 - (s * 2);
      const symbolBits = (byte >> shift) & 0x03;
      const phase = phases[symbolBits];

      // Generate waveform for this symbol
      for (let k = 0; k < SAMPLES_PER_SYMBOL; k++) {
        const t = k; // Reset time t for each symbol for perfect phase alignment per symbol
        // Note: In continuous phase QPSK we might run t globally, but for this digital carrier
        // resetting t ensures orthogonality within the 4-sample window.
        // Formula: A * cos( (2pi * freq * k / rate) + phase )
        
        // Optimization: At 4000Hz/16000Hz, term is (2pi * 0.25 * k) = (pi/2 * k)
        // k=0: 0, k=1: pi/2, k=2: pi, k=3: 3pi/2
        const sampleVal = Math.cos(omega * t + phase);
        
        // Scale to 16-bit signed integer (Max volume for robustness)
        pcmData[sampleIndex++] = sampleVal * 32000;
      }
    }

    if (i % 2000 === 0) {
      onProgress((i / combinedData.length) * 100);
      if (i % 20000 === 0) await new Promise(r => setTimeout(r, 0));
    }
  }

  // Generate WAV
  const wavHeader = createWavHeader(pcmData.byteLength, SAMPLE_RATE);
  const blob = new Blob([wavHeader, pcmData], { type: 'audio/wav' });
  onProgress(100);
  return blob;
};

// Decode Audio to File
export const decodeAudioToFile = async (
  audioFile: File,
  onProgress: (percent: number) => void
): Promise<{ file: Blob, name: string, type: string }> => {
  const arrayBuffer = await audioFile.arrayBuffer();
  // Skip WAV header (44 bytes standard)
  const pcmData = new Int16Array(arrayBuffer.slice(44)); 
  
  const totalSamples = pcmData.length;
  const totalSymbols = Math.floor(totalSamples / SAMPLES_PER_SYMBOL);
  const totalBytes = Math.floor(totalSymbols / 4);

  const decodedBytes = new Uint8Array(totalBytes);
  
  const omega = (Math.PI * 2 * CARRIER_FREQ) / SAMPLE_RATE;

  let byteBuffer = 0;
  let bitCount = 0;
  let byteIndex = 0;

  for (let i = 0; i < totalSymbols; i++) {
    let iCorr = 0;
    let qCorr = 0;

    const startSample = i * SAMPLES_PER_SYMBOL;

    for (let k = 0; k < SAMPLES_PER_SYMBOL; k++) {
      if (startSample + k >= pcmData.length) break;
      const sample = pcmData[startSample + k];
      
      const t = k;
      // Demodulate using correlation
      const refI = Math.cos(omega * t);
      const refQ = Math.sin(omega * t);

      iCorr += sample * refI;
      qCorr += sample * refQ;
    }

    // Coherent Detection
    const X = iCorr;
    const Y = -qCorr; 
    let angle = Math.atan2(Y, X); 
    if (angle < 0) angle += 2 * Math.PI;

    // Map angle to bits
    let bits = 0;
    if (angle >= 0 && angle < Math.PI * 0.5) bits = 0;       // 00
    else if (angle >= Math.PI * 0.5 && angle < Math.PI) bits = 1; // 01
    else if (angle >= Math.PI && angle < Math.PI * 1.5) bits = 2; // 10
    else bits = 3; // 11

    // Reconstruct byte
    byteBuffer = (byteBuffer << 2) | bits;
    bitCount += 2;

    if (bitCount === 8) {
      decodedBytes[byteIndex++] = byteBuffer;
      byteBuffer = 0;
      bitCount = 0;
      
      if (byteIndex % 2000 === 0) {
        onProgress((byteIndex / totalBytes) * 90); // Reserve 10% for decompression
        if (byteIndex % 10000 === 0) await new Promise(r => setTimeout(r, 0));
      }
    }
  }

  // Parse Metadata
  const dataView = new DataView(decodedBytes.buffer);
  const metadataLen = dataView.getUint32(0, true);
  
  if (metadataLen <= 0 || metadataLen > 10000) {
     throw new Error("Invalid audio file or wrong format version.");
  }

  const metadataBytes = decodedBytes.slice(4, 4 + metadataLen);
  let metadataStr = "";
  try {
     metadataStr = bytesToString(metadataBytes);
  } catch(e) {
      throw new Error("Failed to decode metadata.");
  }

  let metadata: { name: string, type: string, origSize: number, comp?: boolean };
  try {
    metadata = JSON.parse(metadataStr);
  } catch (e) {
    throw new Error("Invalid metadata JSON.");
  }

  // Extract Payload (Compressed or Raw)
  let filePayload = decodedBytes.slice(4 + metadataLen);

  // Decompress if needed
  if (metadata.comp) {
    try {
      filePayload = await decompressData(filePayload);
    } catch (e) {
      console.error("Decompression failed", e);
      throw new Error("Failed to decompress file data. The audio might be corrupted.");
    }
  }

  // Ensure exact size matches original
  // GZIP decompression usually returns exact size, but we can double check/slice if needed.
  if (filePayload.length > metadata.origSize) {
    filePayload = filePayload.slice(0, metadata.origSize);
  }

  onProgress(100);
  return {
    file: new Blob([filePayload], { type: metadata.type }),
    name: metadata.name,
    type: metadata.type
  };
};