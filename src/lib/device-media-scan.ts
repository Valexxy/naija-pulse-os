export interface ScannedMediaFile {
  name: string;
  url: string;
  folder: string;
}

const AUDIO_EXT = /\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i;
const VIDEO_EXT = /\.(mp4|webm|mov|mkv|m4v|avi)$/i;

/**
 * Recursively scans a user-chosen device folder using the File System Access API
 * (`showDirectoryPicker`), returning playable object URLs for audio or video files.
 */
export async function scanDeviceMediaFolder(
  kind: "audio" | "video",
  maxFiles = 250
): Promise<ScannedMediaFile[] | null> {
  if (typeof window === "undefined") return null;
  const picker = (window as unknown as {
    showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;
  if (!picker) return null;

  const dir = await picker();
  const re = kind === "audio" ? AUDIO_EXT : VIDEO_EXT;
  const out: ScannedMediaFile[] = [];

  async function walk(handle: FileSystemDirectoryHandle, prefix: string) {
    if (out.length >= maxFiles) return;
    const iter = (handle as unknown as {
      values: () => AsyncIterable<FileSystemHandle>;
    }).values();
    for await (const entry of iter) {
      if (out.length >= maxFiles) break;
      if (entry.kind === "file" && re.test(entry.name)) {
        const file = await (entry as FileSystemFileHandle).getFile();
        out.push({
          name: entry.name.replace(/\.[^.]+$/, ""),
          url: URL.createObjectURL(file),
          folder: prefix || dir.name,
        });
      } else if (entry.kind === "directory") {
        await walk(entry as FileSystemDirectoryHandle, entry.name);
      }
    }
  }

  await walk(dir, dir.name);
  return out;
}
