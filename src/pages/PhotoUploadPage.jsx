import { memo, useRef, useState, useEffect } from "react";
import { useToast } from "../hooks/useToast";
import { setLogin, uploadPhotos, startEmbed } from "../services/api";

const MAX_PHOTOS = 5;
const MAX_SIZE_MB = 5;
const ACCEPTED = ["image/png", "image/jpeg"];
const emptySlots = () => Array(MAX_PHOTOS).fill(null);

function PhotoUploadPage({ studentId = 101 }) {
    const { success, error, info, warn } = useToast();
    const [photos, setPhotos] = useState(emptySlots);
    const [login, setLoginForm] = useState({ user: "", password: "" });
    const [busy, setBusy] = useState(false);
    const inputRefs = useRef([]);
    const photosRef = useRef(photos);
    photosRef.current = photos;

    const revoke = (p) => p && URL.revokeObjectURL(p.previewUrl);

    useEffect(() => () => photosRef.current.forEach(revoke), []);

    const setSlot = (index, value) => {
        revoke(photos[index]);
        setPhotos((prev) => prev.map((p, i) => (i === index ? value : p)));
    };

    const handleFileSelected = (index, event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!ACCEPTED.includes(file.type)) return warn("Only JPG or PNG images.");
        if (file.size > MAX_SIZE_MB * 1024 * 1024) return warn(`Image must be under ${MAX_SIZE_MB} MB.`);
        setSlot(index, { file, previewUrl: URL.createObjectURL(file), error: null });
    };

    const run = async (action) => {
        if (!login.user || !login.password) return warn("Enter username and password.");
        setLogin(login.user, login.password);
        setBusy(true);
        try {
            await action();
        } catch (e) {
            error(e.message);
        } finally {
            setBusy(false);
        }
    };

    const handleSave = () => run(async () => {
        const chosen = photos
            .map((photo, index) => ({ photo, index }))
            .filter((item) => item.photo);
        const results = await uploadPhotos(studentId, chosen.map((c) => c.photo.file));

        // Results come back in the same order as the files
        const next = [...photos];
        let failed = 0;
        results.forEach((result, i) => {
            const { photo, index } = chosen[i];
            if (result.error) {
                failed++;
                next[index] = { ...photo, error: result.error };
            } else {
                revoke(photo);
                next[index] = null;
            }
        });
        setPhotos(next);

        const ok = results.length - failed;
        if (ok) success(`${ok} photo(s) uploaded.`);
        if (failed) error(`${failed} photo(s) failed. You can retry them.`);
    });

    const handleEmbed = () => run(async () => {
        await startEmbed(studentId);
        info("Embedding queued.");
    });

    const clearAll = () => {
        photos.forEach(revoke);
        setPhotos(emptySlots());
    };

    const chosenCount = photos.filter(Boolean).length;

    return (
        <div className="card">
            <div className="section-header">
                <div className="flex-grow">
                    <h2>Upload photos</h2>
                    <div className="text-muted">
                        Add up to {MAX_PHOTOS} images (JPG or PNG, max {MAX_SIZE_MB} MB each).
                    </div>
                </div>
            </div>

            <div className="flex-row" style={{ gap: 8, marginTop: 12 }}>
                <input placeholder="API username" value={login.user}
                    onChange={(e) => setLoginForm({ ...login, user: e.target.value })} />
                <input type="password" placeholder="API password" value={login.password}
                    onChange={(e) => setLoginForm({ ...login, password: e.target.value })} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 14, margin: "16px 0" }}>
                {photos.map((photo, index) => (
                    <div key={index}>
                        <div style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: 10, overflow: "hidden", background: "#fafbfc", border: `2px dashed ${photo?.error ? "#dc2626" : "#c8ccd4"}` }}>
                            {photo ? (
                                <>
                                    <img src={photo.previewUrl} alt={`Upload ${index + 1}`}
                                        style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                    <button type="button" className="btn btn--secondary btn--small" disabled={busy}
                                        onClick={() => setSlot(index, null)} aria-label={`Remove photo ${index + 1}`}
                                        style={{ position: "absolute", top: 6, right: 6 }}>✕</button>
                                </>
                            ) : (
                                <button type="button" disabled={busy}
                                    onClick={() => inputRefs.current[index]?.click()}
                                    style={{ width: "100%", height: "100%", background: "transparent", border: "none", cursor: "pointer", color: "#6b7280" }}>
                                    ＋ Photo {index + 1}
                                </button>
                            )}
                            <input type="file" accept={ACCEPTED.join(",")} style={{ display: "none" }}
                                ref={(el) => { inputRefs.current[index] = el; }}
                                onChange={(e) => handleFileSelected(index, e)} />
                        </div>
                        {photo?.error && <small style={{ color: "#dc2626" }}>{photo.error}</small>}
                    </div>
                ))}
            </div>

            <div className="flex-row" style={{ justifyContent: "flex-end", gap: 8 }}>
                <span className="text-muted flex-grow" aria-live="polite">
                    {chosenCount} of {MAX_PHOTOS} selected
                </span>
                <button className="btn btn--secondary btn--small" onClick={clearAll} disabled={busy || !chosenCount}>Clear all</button>
                <button className="btn btn--small" onClick={handleSave} disabled={busy || !chosenCount}>
                    {busy ? "Please wait..." : "Save photos"}
                </button>
                <button className="btn btn--small" onClick={handleEmbed} disabled={busy}>Embed</button>
            </div>
        </div>
    );
}

export default memo(PhotoUploadPage);