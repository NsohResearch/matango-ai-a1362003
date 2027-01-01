import { MAX_AUDIO_SECONDS } from "@/lib/video-studio";

export const MIN_AUDIO_SECONDS = 2;

export async function decodeAudio(file: File): Promise<AudioBuffer> {
  const context = new AudioContext();
  try {
    return await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error("This recording could not be read. Try an MP3, WAV or M4A file.");
  } finally {
    void context.close();
  }
}

/** Cuts a part out of a recording and saves it as MP3. */
export async function cutToMp3(audio: AudioBuffer, start: number, seconds: number): Promise<Blob> {
  const [{ AudioBufferSource, BufferTarget, Mp3OutputFormat, Output }, { registerMp3Encoder }] = await Promise.all([import("mediabunny"), import("@mediabunny/mp3-encoder")]);
  registerMp3Encoder();
  const length = Math.min(seconds, MAX_AUDIO_SECONDS, audio.duration - start);
  // Resampling here also mixes any channel layout down to stereo.
  const rate = 44100;
  const offline = new OfflineAudioContext(Math.min(2, audio.numberOfChannels), Math.floor(length * rate), rate);
  const node = offline.createBufferSource();
  node.buffer = audio;
  node.connect(offline.destination);
  node.start(0, start, length);
  const part = await offline.startRendering();

  const target = new BufferTarget();
  const output = new Output({ format: new Mp3OutputFormat(), target });
  const source = new AudioBufferSource({ codec: "mp3", bitrate: 128_000 });
  output.addAudioTrack(source);
  await output.start();
  await source.add(part);
  await output.finalize();
  return new Blob([target.buffer!], { type: "audio/mpeg" });
}
