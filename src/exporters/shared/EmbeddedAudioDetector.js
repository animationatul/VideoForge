/**
 * @module EmbeddedAudioDetector
 * Probes video assets with unknown audio status and populates their
 * audioChannels in place, so exporters can tell whether a video clip's
 * source file carries an embedded audio stream.
 *
 * Without this, an asset's audioChannels defaults to 0 (Asset.load() is an
 * unimplemented stub), so every exporter would otherwise treat freshly
 * added video clips as silent even when the source file has audio.
 */

import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/**
 * For each video asset in the ITR whose audioChannels is unknown (0), probe
 * the source file with ffprobe and update audioChannels in-place.
 * Silently skips assets whose files are missing or where ffprobe fails
 * (e.g. ffmpeg/ffprobe not installed) — audioChannels stays 0 in that case.
 *
 * @param {import('../../interchange/IntermediateTimeline.js').default} itr
 * @returns {Promise<void>}
 */
export async function detectEmbeddedAudio(itr) {
  for (const asset of itr.assets) {
    if (!asset.isVideo || asset.audioChannels > 0 || !asset.path) continue;
    const channels = await probeAudioChannels(asset.path);
    if (channels > 0) asset.audioChannels = channels;
  }
}

/**
 * Run ffprobe on a file and return the channel count of its first audio stream.
 * Returns 0 if the file has no audio or if ffprobe cannot be executed.
 * @param {string} filePath
 * @returns {Promise<number>}
 */
export async function probeAudioChannels(filePath) {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error',
      '-select_streams', 'a:0',
      '-show_entries', 'stream=channels',
      '-of', 'csv=p=0',
      filePath,
    ]);
    const n = parseInt(stdout.trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}
