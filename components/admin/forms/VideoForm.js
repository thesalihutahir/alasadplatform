"use client";

import { useEffect, useState } from 'react';
import { AudioLines, FileText, Film, FolderOpen, Image as ImageIcon, Mic } from 'lucide-react';
import { useModal } from '@/context/ModalContext';
import { uploadFile } from '@/lib/adminUpload';
import { clearUploadRecord } from '@/lib/videoUpload';
import { pictureFromUrl } from '@/lib/videoCover';
import { adminPost } from '@/lib/adminApi';
import { hasCover } from '@/components/admin/FillCovers';
import CustomVideoPlayer from '@/components/CustomVideoPlayer';
import PublishPanel from '@/components/admin/PublishPanel';
import SocialField, { useSocial, postSocial } from '@/components/admin/SocialPost';
import VideoFileField, { AdminVideoPreview } from '@/components/admin/VideoFileField';
import { prepareAudio } from '@/components/admin/forms/AudioForm';
import {
    EditorShell, Section, TextField, LanguageField, GroupField, DateField, FileField, CoverField, NotifyField,
    useForm, useSaver, useNotify, usePub, useSameTitle, useCoverPreview, pick, saveCover, today, mb,
} from '@/components/admin/editor';

const fromYouTube = (url) => /ytimg\.com|youtube\.com/.test(url || '');
const KINDS = {
    videos: {
        noun: 'Video', back: '/admin/videos', subtitle: 'Upload a video from this device', group: { field: 'playlist', col: 'video_playlists', noun: 'playlist', label: 'Playlist', extra: { count: 0 } },
        fields: { title: '', category: 'English', playlist: '', date: today(), description: '' }, counters: { views: 0 },
    },
    podcasts: {
        noun: 'Episode', back: '/admin/podcasts', subtitle: 'Upload a podcast episode', group: { field: 'show', col: 'podcast_shows', noun: 'show', label: 'Show', extra: { host: 'Al-Asad Foundation', episodeCount: 0 } },
        fields: { title: '', category: 'English', show: '', season: '', episodeNumber: '', date: today(), description: '' }, counters: { plays: 0 },
    },
};

/** Videos and podcast episodes: the same form, with a season, an episode number and an audio version for podcasts. */
export default function VideoForm({ kind, item, onAgain }) {
    const k = KINDS[kind];
    const podcast = kind === 'podcasts';
    const { showError } = useModal();
    const saver = useSaver({ col: kind, item, back: k.back, noun: k.noun, onAgain });
    const [form, set, patch] = useForm(pick(item, { ...k.fields, date: today() }));
    const [video, setVideo] = useState(item?.videoFile || null);
    const [videoBusy, setVideoBusy] = useState(false);
    const [picked, setPicked] = useState(false); // chosen on this device, not uploaded yet
    const [cover, setCover] = useState({ url: item?.thumbnail || '', file: null });
    const [audio, setAudio] = useState({ file: null, url: item?.audioUrl || '' });
    const [preparing, setPreparing] = useState(false);
    const [pub, setPub] = usePub(item);
    const social = useSocial([form.title, form.description].filter(Boolean).join('\n\n'));
    const notify = useNotify({ kind, title: form.title, body: form.description || form[k.group.field], item });
    const same = useSameTitle(kind, form.title, item?.id);
    const youtube = !video && item?.videoId ? item.videoId : '';

    // Without a chosen cover, a picture from the video is used: a frame of the file, or YouTube's own picture.
    const [taken, setTaken] = useState({ key: '', file: null });
    const wasTaken = !!item?.thumbnailFromVideo && cover.url === item.thumbnail; // saved earlier, from the video it had then
    const chosen = !!cover.file || (hasCover(cover.url) && !wasTaken && !(video && fromYouTube(cover.url)));
    const keep = !!video && !chosen && wasTaken && hasCover(cover.url) && video.key === item.videoFile?.key;
    const taking = !!video && !chosen && !keep && taken.key !== video.key;
    const takenCover = keep ? { url: cover.url, file: null } : video ? { url: '', file: taken.key === video.key ? taken.file : null } : { url: youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : '', file: null };
    const finalCover = chosen ? cover : takenCover;
    const coverUrl = useCoverPreview(finalCover);
    const wanted = taking ? video.key : '';
    useEffect(() => {
        if (!wanted) return undefined;
        let alive = true;
        adminPost('/api/admin/video-upload', { action: 'preview', key: wanted }).then((r) => pictureFromUrl(r.url)).catch(() => null)
            .then((file) => { if (alive) setTaken({ key: wanted, file }); });
        return () => { alive = false; };
    }, [wanted]);

    const chooseAudio = async (f) => {
        setPreparing(true);
        try { const file = await prepareAudio(f, showError); if (file) setAudio({ file, url: '' }); } finally { setPreparing(false); }
    };

    const build = async (onProgress) => {
        const data = {
            ...form, title: form.title.trim(), videoFile: video, thumbnail: await saveCover(finalCover, 'video_thumbnails'), thumbnailFromVideo: !!video && !chosen && !!(finalCover.file || finalCover.url),
            // Older videos from YouTube keep playing until a file is uploaded for them.
            videoId: item?.videoId || null, url: item?.url || '',
        };
        if (podcast) data.audioUrl = audio.file ? await uploadFile(audio.file, 'podcast_audios', { onProgress }) : audio.url;
        return { data: item ? data : { ...data, ...k.counters }, image: data.thumbnail };
    };
    const audioFile = audio.file ? { name: audio.file.name, size: mb(audio.file.size) } : audio.url ? { name: 'Audio version' } : null;

    return (
        <EditorShell title={item ? `Edit ${podcast ? 'episode' : 'video'}` : `New ${podcast ? 'episode' : 'video'}`} subtitle={item ? form.title : k.subtitle} saver={saver} pub={pub} notify={notify}
            waiting={videoBusy ? 'The video is still uploading' : preparing ? 'Getting the audio ready' : taking ? 'Taking a cover from the video' : ''} watch={[form, video, cover, audio, pub]}
            need={[['title', 'a title', !form.title.trim()], ['video-file', picked ? 'the video upload' : 'a video', picked || (!video && !youtube)]]}
            onSave={(p) => saver.save({ pub: p, notify, build, after: async (id) => { clearUploadRecord(); return pub.status === 'Published' && video?.key ? postSocial(social, { media: { kind: 'video', key: video.key }, title: form.title.trim(), item: { collection: kind, id } }) : ''; } })}
            side={<>
                <Section title="Cover picture" hint="Taken from the video if you don't choose one." icon={ImageIcon}><CoverField value={chosen ? cover : { url: '', file: null }} onChange={setCover} taken={chosen ? '' : coverUrl} busy={taking} /></Section>
                <Section title="Organise" icon={FolderOpen}>
                    <LanguageField value={form.category} onChange={(v) => patch({ category: v, [k.group.field]: '' })} />
                    <GroupField {...k.group} value={form[k.group.field]} onChange={set(k.group.field)} language={form.category} />
                    {podcast && (
                        <div className="grid grid-cols-2 gap-3">
                            <TextField id="season" label="Season" inputMode="numeric" max={10} value={form.season} onChange={set('season')} placeholder="1" />
                            <TextField id="episode" label="Episode" inputMode="numeric" max={10} value={form.episodeNumber} onChange={set('episodeNumber')} placeholder="1" />
                        </div>
                    )}
                    <DateField label="Date" value={form.date} onChange={set('date')} />
                </Section>
                <PublishPanel value={pub} onChange={setPub} />
                <NotifyField value={notify} status={pub.status} image={coverUrl} />
                {video?.key && <SocialField value={social} kind="video" status={pub.status} />}
            </>}>
            <Section title="Video" icon={Film}>
                {video ? <AdminVideoPreview file={video} poster={coverUrl} /> : youtube && !picked ? (
                    <div>
                        <CustomVideoPlayer videoId={youtube} title={form.title} autoPlay={false} resume={false} compact />
                        <p className="mt-2 text-[12px] text-gray-500">Plays from YouTube until you upload a file.</p>
                    </div>
                ) : null}
                <VideoFileField value={video} onChange={setVideo} onPicture={(file, key) => setTaken({ key, file })} onBusy={setVideoBusy} onPicked={setPicked} />
            </Section>
            <Section title="Details" icon={FileText}>
                <TextField id="title" label="Title" required big max={200} value={form.title} onChange={set('title')} placeholder={podcast ? 'For example: Raising children with good character' : 'For example: Friday lecture on patience'} warning={same ? `Another ${podcast ? 'episode' : 'video'} already has this title.` : ''} />
                <TextField id="description" label="Description" note="(optional)" rows={5} max={5000} value={form.description} onChange={set('description')} placeholder="What is it about?" />
            </Section>
            {podcast && (
                <Section title="Audio version" hint="Optional. For people who prefer to listen." icon={Mic}>
                    <FileField id="audio-file" current={audioFile} busy={preparing} onPick={chooseAudio} onRemove={() => setAudio({ file: null, url: '' })} accept="audio/*" title="Choose an audio file" hint="It is made smaller before upload." icon={AudioLines} />
                </Section>
            )}
        </EditorShell>
    );
}
