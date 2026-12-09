/**
 * Pure TypeScript Matroska (MKV / WebM) & MP4 (tx3g / wvtt) Embedded Subtitle Demuxer
 * Extracts full embedded subtitle tracks directly from video File/Blob objects or HTTP Range streams.
 */

export interface ExtractedEmbeddedTrack {
  id: string;
  label: string;
  lang: string;
  source: 'embedded';
  content: string; // Formatted as standard SRT
  cueCount: number;
}

interface RawCue {
  startSec: number;
  endSec: number;
  text: string;
}

interface MkvSubtitleTrackInfo {
  trackNumber: number;
  codecId: string;
  lang: string;
  name: string;
  cues: RawCue[];
}

function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(Math.min(999, ms)).padStart(3, '0')}`;
}

function cuesToSrt(cues: RawCue[]): string {
  const sorted = [...cues]
    .filter((c) => c.text && c.text.trim().length > 0)
    .sort((a, b) => a.startSec - b.startSec);

  // Deduplicate identical overlapping cues
  const deduped: RawCue[] = [];
  for (const cue of sorted) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.abs(prev.startSec - cue.startSec) < 0.05 && prev.text === cue.text) {
      continue;
    }
    if (cue.endSec <= cue.startSec) {
      cue.endSec = cue.startSec + 3.0;
    }
    deduped.push(cue);
  }

  return deduped
    .map(
      (c, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(c.startSec)} --> ${formatSrtTimestamp(c.endSec)}\n${c.text.trim()}`
    )
    .join('\n\n');
}

function cleanMkvSubtitlePayload(rawText: string, codecId: string): string {
  let text = rawText.replace(/\x00/g, '').trim();
  if (!text) return '';

  // In Matroska S_TEXT/ASS or S_TEXT/SSA, each Block payload is formatted as:
  // ReadOrder,Layer,Style,Name,MarginL,MarginR,MarginV,Effect,Text (8 commas before Text)
  if (codecId.includes('ASS') || codecId.includes('SSA') || /^\d+,\d+,/.test(text)) {
    let commaCount = 0;
    let textStartIdx = -1;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === ',') {
        commaCount++;
        if (commaCount === 8) {
          textStartIdx = i + 1;
          break;
        }
      }
    }
    if (textStartIdx !== -1) {
      text = text.slice(textStartIdx);
    }
    // Strip ASS vector drawing commands {\p1}...{\p0}
    if (/\\p[1-9]/.test(text)) return '';
    // Strip ASS override tags like {\pos(x,y)} {\fad(a,b)} {\an8}
    text = text
      .replace(/\{[^}]*\}/g, '')
      .replace(/\\N/gi, '\n')
      .replace(/\\h/g, ' ')
      .trim();
  } else {
    // Standard S_TEXT/UTF8 or WebVTT
    text = text.replace(/\{[^}]*\}/g, '').trim();
  }

  return text;
}

// Read an EBML Variable-Length Integer (VINT)
function readVint(
  buf: Uint8Array,
  offset: number
): { raw: number; value: number; length: number; isUnknownSize: boolean } | null {
  if (offset >= buf.length) return null;
  const first = buf[offset];
  if (first === 0) return null;

  let length = 1;
  let mask = 0x80;
  while (length <= 8 && (first & mask) === 0) {
    length++;
    mask >>= 1;
  }
  if (length > 8 || offset + length > buf.length) return null;

  let raw = first;
  let value = first & (mask - 1);
  let allOnes = value === mask - 1;

  for (let i = 1; i < length; i++) {
    const b = buf[offset + i];
    raw = raw * 256 + b;
    value = value * 256 + b;
    if (b !== 0xff) allOnes = false;
  }

  return { raw, value, length, isUnknownSize: allOnes };
}

function readEbmlUint(buf: Uint8Array, offset: number, size: number): number {
  let val = 0;
  const end = Math.min(buf.length, offset + size);
  for (let i = offset; i < end; i++) {
    val = val * 256 + buf[i];
  }
  return val;
}

function readEbmlString(buf: Uint8Array, offset: number, size: number): string {
  const slice = buf.subarray(offset, Math.min(buf.length, offset + size));
  return new TextDecoder('utf-8').decode(slice).replace(/\x00/g, '').trim();
}

/**
 * Parse Matroska (MKV / WebM) tracks and clusters from a File/Blob in the browser
 */
async function demuxMkvFromBlob(file: Blob): Promise<ExtractedEmbeddedTrack[]> {
  const headerSize = Math.min(file.size, 2 * 1024 * 1024);
  const headerBuf = new Uint8Array(await file.slice(0, headerSize).arrayBuffer());

  // Check EBML magic header 0x1A45DFA3
  if (
    headerBuf.length < 4 ||
    headerBuf[0] !== 0x1a ||
    headerBuf[1] !== 0x45 ||
    headerBuf[2] !== 0xdf ||
    headerBuf[3] !== 0xa3
  ) {
    return [];
  }

  let timecodeScaleNs = 1000000; // Default 1ms
  const subtitleTracks = new Map<number, MkvSubtitleTrackInfo>();

  // Parse Segment Header (Info & Tracks)
  const parseTrackEntry = (buf: Uint8Array, start: number, end: number) => {
    let pos = start;
    let trackNumber = 0;
    let trackType = 0;
    let codecId = '';
    let lang = '';
    let name = '';

    while (pos < end) {
      const idVint = readVint(buf, pos);
      if (!idVint) break;
      pos += idVint.length;
      const sizeVint = readVint(buf, pos);
      if (!sizeVint) break;
      pos += sizeVint.length;

      const dataStart = pos;
      const dataEnd = Math.min(end, dataStart + sizeVint.value);

      if (idVint.raw === 0xd7) {
        trackNumber = readEbmlUint(buf, dataStart, sizeVint.value);
      } else if (idVint.raw === 0x83) {
        trackType = readEbmlUint(buf, dataStart, sizeVint.value);
      } else if (idVint.raw === 0x86) {
        codecId = readEbmlString(buf, dataStart, sizeVint.value);
      } else if (idVint.raw === 0x22b59c || idVint.raw === 0x22b59d) {
        lang = readEbmlString(buf, dataStart, sizeVint.value);
      } else if (idVint.raw === 0x536e) {
        name = readEbmlString(buf, dataStart, sizeVint.value);
      }

      pos = dataEnd;
    }

    const isSub =
      trackType === 0x11 ||
      codecId.startsWith('S_TEXT/') ||
      codecId.startsWith('S_UTF8') ||
      codecId.startsWith('S_ASS') ||
      codecId.startsWith('S_SSA') ||
      codecId.startsWith('S_VOBSUB');

    if (trackNumber > 0 && isSub && !codecId.includes('VOBSUB') && !codecId.includes('PGS')) {
      subtitleTracks.set(trackNumber, {
        trackNumber,
        codecId: codecId || 'S_TEXT/UTF8',
        lang: lang || 'und',
        name: name || '',
        cues: []
      });
    }
  };

  // Scan headerBuf for Tracks (0x1654AE6B) and TimestampScale (0x2AD7B1)
  for (let i = 0; i < headerBuf.length - 8; i++) {
    // TimestampScale 0x2AD7B1
    if (headerBuf[i] === 0x2a && headerBuf[i + 1] === 0xd7 && headerBuf[i + 2] === 0xb1) {
      const sz = readVint(headerBuf, i + 3);
      if (sz && sz.value >= 1 && sz.value <= 8) {
        const val = readEbmlUint(headerBuf, i + 3 + sz.length, sz.value);
        if (val > 0) timecodeScaleNs = val;
      }
    }
    // Tracks 0x1654AE6B
    if (
      headerBuf[i] === 0x16 &&
      headerBuf[i + 1] === 0x54 &&
      headerBuf[i + 2] === 0xae &&
      headerBuf[i + 3] === 0x6b
    ) {
      const sz = readVint(headerBuf, i + 4);
      if (sz) {
        let tPos = i + 4 + sz.length;
        const tEnd = Math.min(headerBuf.length, tPos + sz.value);
        while (tPos < tEnd) {
          const entryId = readVint(headerBuf, tPos);
          if (!entryId) break;
          tPos += entryId.length;
          const entrySize = readVint(headerBuf, tPos);
          if (!entrySize) break;
          tPos += entrySize.length;
          if (entryId.raw === 0xae) {
            parseTrackEntry(headerBuf, tPos, Math.min(tEnd, tPos + entrySize.value));
          }
          tPos += entrySize.value;
        }
        break;
      }
    }
  }

  if (subtitleTracks.size === 0) {
    return [];
  }

  const timeScaleSec = timecodeScaleNs / 1e9;

  // Step 2: Walk through the file in 16MB chunks to scan all Clusters (0x1F43B675)
  const CHUNK_SIZE = 16 * 1024 * 1024;
  const OVERLAP = 64 * 1024;
  let fileOffset = 0;

  while (fileOffset < file.size) {
    const readEnd = Math.min(file.size, fileOffset + CHUNK_SIZE);
    const chunk = new Uint8Array(await file.slice(fileOffset, readEnd).arrayBuffer());

    let pos = 0;
    while (pos < chunk.length - 12) {
      // Find Cluster ID: 0x1F 0x43 0xB6 0x75
      if (
        chunk[pos] === 0x1f &&
        chunk[pos + 1] === 0x43 &&
        chunk[pos + 2] === 0xb6 &&
        chunk[pos + 3] === 0x75
      ) {
        const cSizeVint = readVint(chunk, pos + 4);
        if (!cSizeVint) {
          pos++;
          continue;
        }
        let cPos = pos + 4 + cSizeVint.length;
        const cEnd = cSizeVint.isUnknownSize
          ? chunk.length
          : Math.min(chunk.length, cPos + cSizeVint.value);

        let clusterTimecode = 0;

        while (cPos < cEnd - 4) {
          // Stop if we hit a new Cluster when size was unknown
          if (
            chunk[cPos] === 0x1f &&
            chunk[cPos + 1] === 0x43 &&
            chunk[cPos + 2] === 0xb6 &&
            chunk[cPos + 3] === 0x75
          ) {
            break;
          }

          const elId = readVint(chunk, cPos);
          if (!elId) break;
          cPos += elId.length;
          const elSize = readVint(chunk, cPos);
          if (!elSize) break;
          cPos += elSize.length;

          const elDataStart = cPos;
          const elDataEnd = elSize.isUnknownSize
            ? cEnd
            : Math.min(chunk.length, elDataStart + elSize.value);

          if (elId.raw === 0xe7) {
            // Cluster Timecode
            clusterTimecode = readEbmlUint(chunk, elDataStart, elSize.value);
          } else if (elId.raw === 0xa3) {
            // SimpleBlock
            const trackVint = readVint(chunk, elDataStart);
            if (trackVint && subtitleTracks.has(trackVint.value)) {
              const track = subtitleTracks.get(trackVint.value)!;
              const headerLen = trackVint.length + 3; // trackVint + int16 relTime + 1 byte flags
              if (elDataStart + headerLen < elDataEnd) {
                const relTime =
                  (chunk[elDataStart + trackVint.length] << 8) |
                  chunk[elDataStart + trackVint.length + 1];
                const signedRelTime = relTime >= 0x8000 ? relTime - 0x10000 : relTime;
                const rawPayload = readEbmlString(
                  chunk,
                  elDataStart + headerLen,
                  elDataEnd - (elDataStart + headerLen)
                );
                const text = cleanMkvSubtitlePayload(rawPayload, track.codecId);
                if (text) {
                  const startSec = (clusterTimecode + signedRelTime) * timeScaleSec;
                  track.cues.push({
                    startSec,
                    endSec: startSec + 3.5,
                    text
                  });
                }
              }
            }
          } else if (elId.raw === 0xa0) {
            // BlockGroup (contains Block 0xA1 and optional BlockDuration 0x9B)
            let bgPos = elDataStart;
            let matchedTrack: MkvSubtitleTrackInfo | undefined;
            let blockStartSec = 0;
            let blockDurationUnits = 0;
            let blockText = '';

            while (bgPos < elDataEnd - 2) {
              const subId = readVint(chunk, bgPos);
              if (!subId) break;
              bgPos += subId.length;
              const subSize = readVint(chunk, bgPos);
              if (!subSize) break;
              bgPos += subSize.length;

              const subDataStart = bgPos;
              const subDataEnd = Math.min(elDataEnd, subDataStart + subSize.value);

              if (subId.raw === 0xa1) {
                const trackVint = readVint(chunk, subDataStart);
                if (!trackVint || !subtitleTracks.has(trackVint.value)) {
                  // Not a subtitle block! Skip the entire BlockGroup immediately for speed
                  break;
                }
                matchedTrack = subtitleTracks.get(trackVint.value)!;
                const headerLen = trackVint.length + 3;
                if (subDataStart + headerLen <= subDataEnd) {
                  const relTime =
                    (chunk[subDataStart + trackVint.length] << 8) |
                    chunk[subDataStart + trackVint.length + 1];
                  const signedRelTime = relTime >= 0x8000 ? relTime - 0x10000 : relTime;
                  blockStartSec = (clusterTimecode + signedRelTime) * timeScaleSec;
                  const rawPayload = readEbmlString(
                    chunk,
                    subDataStart + headerLen,
                    subDataEnd - (subDataStart + headerLen)
                  );
                  blockText = cleanMkvSubtitlePayload(rawPayload, matchedTrack.codecId);
                }
              } else if (subId.raw === 0x9b) {
                blockDurationUnits = readEbmlUint(chunk, subDataStart, subSize.value);
              }

              bgPos = subDataEnd;
            }

            if (matchedTrack && blockText) {
              const durationSec =
                blockDurationUnits > 0 ? blockDurationUnits * timeScaleSec : 3.2;
              matchedTrack.cues.push({
                startSec: blockStartSec,
                endSec: blockStartSec + durationSec,
                text: blockText
              });
            }
          }

          if (elDataEnd <= cPos) break;
          cPos = elDataEnd;
        }

        pos = Math.max(pos + 4, cPos);
      } else {
        pos++;
      }
    }

    if (readEnd >= file.size) break;
    fileOffset = readEnd - OVERLAP;
  }

  const results: ExtractedEmbeddedTrack[] = [];
  for (const [, track] of subtitleTracks) {
    if (track.cues.length > 0) {
      const srtContent = cuesToSrt(track.cues);
      const hasArabic = /[\u0600-\u06FF]/.test(srtContent);
      const langLabel =
        hasArabic || /ar|ara/i.test(track.lang)
          ? 'العربية'
          : /en|eng/i.test(track.lang)
          ? 'English'
          : track.lang;
      results.push({
        id: `mkv-track-${track.trackNumber}`,
        label: `${track.name ? track.name + ' • ' : ''}${langLabel} (${track.cues.length})`,
        lang: hasArabic ? 'ar' : track.lang,
        source: 'embedded',
        content: srtContent,
        cueCount: track.cues.length
      });
    }
  }

  // Sort Arabic tracks first
  results.sort((a, b) => (b.lang === 'ar' ? 1 : 0) - (a.lang === 'ar' ? 1 : 0));
  return results;
}

/**
 * Parse MP4 / M4V / MOV embedded subtitle tracks (tx3g / wvtt) from a File/Blob
 */
async function demuxMp4FromBlob(file: Blob): Promise<ExtractedEmbeddedTrack[]> {
  // Locate moov atom (can be at start or end of MP4 file)
  let moovBuf: Uint8Array | null = null;
  let offset = 0;

  while (offset < file.size - 8) {
    const header = new Uint8Array(await file.slice(offset, offset + 16).arrayBuffer());
    if (header.length < 8) break;
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
    let boxSize = view.getUint32(0);
    const boxType = String.fromCharCode(header[4], header[5], header[6], header[7]);

    if (boxSize === 1 && header.length >= 16) {
      const high = view.getUint32(8);
      const low = view.getUint32(12);
      boxSize = high * 4294967296 + low;
    } else if (boxSize === 0) {
      boxSize = file.size - offset;
    }

    if (boxSize < 8) break;

    if (boxType === 'moov' && boxSize <= 35 * 1024 * 1024) {
      moovBuf = new Uint8Array(await file.slice(offset, offset + boxSize).arrayBuffer());
      break;
    }
    offset += boxSize;
  }

  if (!moovBuf) return [];

  const results: ExtractedEmbeddedTrack[] = [];
  const view = new DataView(moovBuf.buffer, moovBuf.byteOffset, moovBuf.byteLength);

  const findBoxes = (start: number, end: number, targetType: string): { start: number; end: number }[] => {
    const found: { start: number; end: number }[] = [];
    let p = start;
    while (p < end - 8) {
      const sz = view.getUint32(p);
      const tp = String.fromCharCode(moovBuf![p + 4], moovBuf![p + 5], moovBuf![p + 6], moovBuf![p + 7]);
      if (sz < 8 || p + sz > end) break;
      if (tp === targetType) {
        found.push({ start: p + 8, end: p + sz });
      }
      p += sz;
    }
    return found;
  };

  const traks = findBoxes(8, moovBuf.length, 'trak');
  let trackIdx = 1;

  for (const trak of traks) {
    const mdias = findBoxes(trak.start, trak.end, 'mdia');
    if (!mdias.length) continue;
    const mdia = mdias[0];

    // Check hdlr for 'sbtl' or 'text' or 'subp'
    const hdlrs = findBoxes(mdia.start, mdia.end, 'hdlr');
    if (!hdlrs.length) continue;
    const hdlr = hdlrs[0];
    if (hdlr.end - hdlr.start < 12) continue;
    const handlerType = String.fromCharCode(
      moovBuf[hdlr.start + 8],
      moovBuf[hdlr.start + 9],
      moovBuf[hdlr.start + 10],
      moovBuf[hdlr.start + 11]
    );
    if (!['sbtl', 'text', 'subp'].includes(handlerType)) continue;

    // Read mdhd for timescale & language
    let timescale = 1000;
    const mdhds = findBoxes(mdia.start, mdia.end, 'mdhd');
    if (mdhds.length > 0) {
      const mdhd = mdhds[0];
      const version = moovBuf[mdhd.start];
      timescale = version === 1 ? view.getUint32(mdhd.start + 20) : view.getUint32(mdhd.start + 12);
    }

    const minfs = findBoxes(mdia.start, mdia.end, 'minf');
    if (!minfs.length) continue;
    const stbls = findBoxes(minfs[0].start, minfs[0].end, 'stbl');
    if (!stbls.length) continue;
    const stbl = stbls[0];

    // stts (Sample-to-Time)
    const sampleDurations: number[] = [];
    const sttsBoxes = findBoxes(stbl.start, stbl.end, 'stts');
    if (sttsBoxes.length > 0) {
      const s = sttsBoxes[0].start;
      const count = view.getUint32(s + 4);
      let p = s + 8;
      for (let i = 0; i < count && p + 8 <= sttsBoxes[0].end; i++) {
        const sampleCount = view.getUint32(p);
        const sampleDelta = view.getUint32(p + 4);
        for (let j = 0; j < Math.min(sampleCount, 20000); j++) {
          sampleDurations.push(sampleDelta);
        }
        p += 8;
      }
    }

    // stsz (Sample Sizes)
    const sampleSizes: number[] = [];
    const stszBoxes = findBoxes(stbl.start, stbl.end, 'stsz');
    if (stszBoxes.length > 0) {
      const s = stszBoxes[0].start;
      const uniformSize = view.getUint32(s + 4);
      const count = view.getUint32(s + 8);
      let p = s + 12;
      for (let i = 0; i < Math.min(count, 20000); i++) {
        if (uniformSize > 0) {
          sampleSizes.push(uniformSize);
        } else if (p + 4 <= stszBoxes[0].end) {
          sampleSizes.push(view.getUint32(p));
          p += 4;
        }
      }
    }

    // stsc (Sample-to-Chunk)
    const stscEntries: { firstChunk: number; samplesPerChunk: number }[] = [];
    const stscBoxes = findBoxes(stbl.start, stbl.end, 'stsc');
    if (stscBoxes.length > 0) {
      const s = stscBoxes[0].start;
      const count = view.getUint32(s + 4);
      let p = s + 8;
      for (let i = 0; i < count && p + 12 <= stscBoxes[0].end; i++) {
        stscEntries.push({
          firstChunk: view.getUint32(p),
          samplesPerChunk: view.getUint32(p + 4)
        });
        p += 12;
      }
    }

    // stco / co64 (Chunk Offsets)
    const chunkOffsets: number[] = [];
    const stcoBoxes = findBoxes(stbl.start, stbl.end, 'stco');
    const co64Boxes = findBoxes(stbl.start, stbl.end, 'co64');
    if (stcoBoxes.length > 0) {
      const s = stcoBoxes[0].start;
      const count = view.getUint32(s + 4);
      let p = s + 8;
      for (let i = 0; i < count && p + 4 <= stcoBoxes[0].end; i++) {
        chunkOffsets.push(view.getUint32(p));
        p += 4;
      }
    } else if (co64Boxes.length > 0) {
      const s = co64Boxes[0].start;
      const count = view.getUint32(s + 4);
      let p = s + 8;
      for (let i = 0; i < count && p + 8 <= co64Boxes[0].end; i++) {
        const high = view.getUint32(p);
        const low = view.getUint32(p + 4);
        chunkOffsets.push(high * 4294967296 + low);
        p += 8;
      }
    }

    if (sampleSizes.length === 0 || chunkOffsets.length === 0) continue;

    // Map each sample to its byte offset and timestamp
    const cues: RawCue[] = [];
    let sampleIdx = 0;
    let currentTick = 0;

    for (let chunkIdx = 0; chunkIdx < chunkOffsets.length && sampleIdx < sampleSizes.length; chunkIdx++) {
      const chunkNum = chunkIdx + 1;
      let samplesInThisChunk = 1;
      for (let sIdx = 0; sIdx < stscEntries.length; sIdx++) {
        if (chunkNum >= stscEntries[sIdx].firstChunk) {
          samplesInThisChunk = stscEntries[sIdx].samplesPerChunk;
        }
      }

      let bytePos = chunkOffsets[chunkIdx];
      for (let k = 0; k < samplesInThisChunk && sampleIdx < sampleSizes.length; k++) {
        const sz = sampleSizes[sampleIdx];
        const dur = sampleDurations[sampleIdx] || timescale * 2;
        const startSec = currentTick / (timescale || 1000);
        const endSec = (currentTick + dur) / (timescale || 1000);
        currentTick += dur;

        if (sz > 2 && sz < 8192 && bytePos + sz <= file.size) {
          const sampleBuf = new Uint8Array(await file.slice(bytePos, bytePos + sz).arrayBuffer());
          // tx3g starts with 2-byte uint16 text length
          const textLen = (sampleBuf[0] << 8) | sampleBuf[1];
          if (textLen > 0 && 2 + textLen <= sampleBuf.length) {
            const text = new TextDecoder('utf-8')
              .decode(sampleBuf.subarray(2, 2 + textLen))
              .trim();
            if (text) {
              cues.push({ startSec, endSec, text });
            }
          }
        }

        bytePos += sz;
        sampleIdx++;
      }
    }

    if (cues.length > 0) {
      const srtContent = cuesToSrt(cues);
      const hasArabic = /[\u0600-\u06FF]/.test(srtContent);
      results.push({
        id: `mp4-sub-${trackIdx}`,
        label: `ترجمة مدمجة ${trackIdx}${hasArabic ? ' • العربية' : ''} (${cues.length})`,
        lang: hasArabic ? 'ar' : `track-${trackIdx}`,
        source: 'embedded',
        content: srtContent,
        cueCount: cues.length
      });
      trackIdx++;
    }
  }

  return results;
}

/**
 * Main entry point: Extract all embedded subtitle tracks from a browser File or Blob
 */
export async function extractAllEmbeddedSubtitleTracksFromFile(
  file: Blob
): Promise<ExtractedEmbeddedTrack[]> {
  try {
    // 1. Try MKV / WebM EBML Demuxer
    const mkvTracks = await demuxMkvFromBlob(file);
    if (mkvTracks.length > 0) return mkvTracks;

    // 2. Try MP4 / MOV tx3g Demuxer
    const mp4Tracks = await demuxMp4FromBlob(file);
    if (mp4Tracks.length > 0) return mp4Tracks;

    // 3. Fallback raw text scan on first 16MB for raw SRT / ASS streams
    const sliceSize = Math.min(file.size, 16 * 1024 * 1024);
    const buf = await file.slice(0, sliceSize).arrayBuffer();
    const rawStr = new TextDecoder('utf-8', { fatal: false }).decode(buf);

    const srtMatches = rawStr.match(
      /\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}[\s\S]{1,220}?(?=\n\n|\r\n\r\n|\x00)/g
    );
    if (srtMatches && srtMatches.length >= 2) {
      const content = srtMatches
        .map((m, i) => `${i + 1}\n${m.replace(/\x00/g, '').trim()}`)
        .join('\n\n');
      return [
        {
          id: 'raw-embedded-srt',
          label: `ترجمة مدمجة (${srtMatches.length})`,
          lang: /[\u0600-\u06FF]/.test(content) ? 'ar' : 'embedded',
          source: 'embedded',
          content,
          cueCount: srtMatches.length
        }
      ];
    }
  } catch (err) {
    console.warn('Subtitle demux warning:', err);
  }
  return [];
}

/**
 * Extracts embedded subtitle tracks from an in-memory File, a blob: URL, or a stream URL
 */
export async function extractEmbeddedSubtitlesFromAnySource(
  memFile?: File | Blob | null,
  videoUrl?: string
): Promise<ExtractedEmbeddedTrack[]> {
  if (memFile && memFile.size > 0) {
    const tracks = await extractAllEmbeddedSubtitleTracksFromFile(memFile);
    if (tracks.length > 0) return tracks;
  }

  if (videoUrl) {
    try {
      if (videoUrl.startsWith('blob:')) {
        const res = await fetch(videoUrl);
        if (res.ok) {
          const blob = await res.blob();
          if (blob.size > 0) {
            const tracks = await extractAllEmbeddedSubtitleTracksFromFile(blob);
            if (tracks.length > 0) return tracks;
          }
        }
      } else {
        const rangeRes = await fetch(videoUrl, {
          headers: { Range: 'bytes=0-25165823' }
        });
        if (rangeRes.ok) {
          const blob = await rangeRes.blob();
          if (blob.size > 0) {
            const tracks = await extractAllEmbeddedSubtitleTracksFromFile(blob);
            if (tracks.length > 0) return tracks;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return [];
}

