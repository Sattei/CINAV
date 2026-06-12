import { useEffect, useMemo, useRef, useState } from 'react';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function formatBytes(bytes) {
  if (!bytes) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** unitIndex;
  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function UploadZone({ label, file, previewUrl, onFileSelect, disabled }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (nextFile) => {
    if (!nextFile) {
      return;
    }

    if (!ACCEPTED_TYPES.includes(nextFile.type)) {
      return;
    }

    onFileSelect(nextFile);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    handleFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div className="flex flex-1 flex-col gap-3">
      <span className="text-sm font-medium text-zinc-300">{label}</span>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        disabled={disabled}
        className={[
          'group relative flex min-h-[15rem] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed bg-zinc-900 px-4 py-5 text-center transition',
          isDragging ? 'border-zinc-400' : 'border-zinc-700 hover:border-zinc-500',
          disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />

        {previewUrl ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <img
              src={previewUrl}
              alt={label}
              className="h-40 w-full rounded-xl object-contain"
            />
            <div className="space-y-1">
              <p className="max-w-[14rem] truncate text-sm font-medium text-zinc-100">{file.name}</p>
              <p className="text-xs text-zinc-400">{formatBytes(file.size)}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-700 bg-zinc-950 text-zinc-300 transition group-hover:border-zinc-500">
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current stroke-1.5">
                <path d="M12 16V4m0 0l-4 4m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 16v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
              </svg>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-100">Click to browse or drag an image here</p>
              <p className="text-xs text-zinc-500">JPEG, PNG, or WebP</p>
            </div>
          </div>
        )}
      </button>
    </div>
  );
}

function Spinner() {
  return (
    <span className="inline-flex h-4 w-4 animate-spin rounded-full border-2 border-zinc-700 border-t-zinc-100" />
  );
}

function UploadPanel({ onSubmit, isLoading }) {
  const [referenceFile, setReferenceFile] = useState(null);
  const [currentFile, setCurrentFile] = useState(null);

  const referencePreview = useMemo(
    () => (referenceFile ? URL.createObjectURL(referenceFile) : null),
    [referenceFile]
  );
  const currentPreview = useMemo(
    () => (currentFile ? URL.createObjectURL(currentFile) : null),
    [currentFile]
  );

  useEffect(() => () => {
    if (referencePreview) {
      URL.revokeObjectURL(referencePreview);
    }
  }, [referencePreview]);

  useEffect(() => () => {
    if (currentPreview) {
      URL.revokeObjectURL(currentPreview);
    }
  }, [currentPreview]);

  const canSubmit = referenceFile && currentFile && !isLoading;

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-5 shadow-2xl shadow-black/20">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-50">Shot Upload</h2>
          <p className="text-sm text-zinc-400">Compare your scene against a reference frame.</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 xl:flex-row">
        <UploadZone
          label="Reference Shot"
          file={referenceFile}
          previewUrl={referencePreview}
          onFileSelect={setReferenceFile}
          disabled={isLoading}
        />
        <UploadZone
          label="Your Scene"
          file={currentFile}
          previewUrl={currentPreview}
          onFileSelect={setCurrentFile}
          disabled={isLoading}
        />
      </div>

      <button
        type="button"
        onClick={() => onSubmit(referenceFile, currentFile)}
        disabled={!canSubmit}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
      >
        {isLoading ? <Spinner /> : null}
        {isLoading ? 'Analyzing...' : 'Analyze'}
      </button>
    </section>
  );
}

export default UploadPanel;
