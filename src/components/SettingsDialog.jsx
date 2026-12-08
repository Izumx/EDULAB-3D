// One settings window for the whole app, opened from the menu or from any lab header:
// hand control on the left, comfort (language, text size, contrast, motion, sound) on the right.
// Every option is a row of big buttons, so it can be changed with the hand cursor too.
import React, { useEffect, useId, useRef } from 'react';
import { Accessibility, Contrast, Dumbbell, Gauge, Hand, Languages, Magnet, Settings, Sparkles, Timer, Type, Video, Volume2, X } from 'lucide-react';
import { useHandStatus } from '../hand/handStore';
import { setHandSettings, useHandSettings } from '../hand/settings';
import { startTracker } from '../hand/tracker';
import { LANGS, setLang, useLang, useTr } from '../i18n/lang';
import { closeDialog, openDialog, useDialog } from '../ui/dialogs';
import { setPrefs, usePrefs } from '../ui/prefs';
import './SettingsDialog.css';

function Row({ icon, title, hint, children }) {
    const tr = useTr();
    const Icon = icon;
    return (
        <div className="set-row">
            <div className="set-row-head">
                <span className="set-row-ico"><Icon aria-hidden="true" /></span>
                <div>
                    <div className="set-row-title">{tr(title)}</div>
                    {hint && <p className="set-row-hint">{tr(hint)}</p>}
                </div>
            </div>
            {children}
        </div>
    );
}

// segmented control: options = [[value, label, className?]]
function Seg({ value, options, onChange, label }) {
    const tr = useTr();
    return (
        <div className="segmented set-seg" role="group" aria-label={tr(label)}>
            {options.map(([v, text, cls]) => (
                <button key={String(v)} className={`btn btn-small${value === v ? ' active' : ''}${cls ? ` ${cls}` : ''}`}
                    aria-pressed={value === v} onClick={() => onChange(v)}>{tr(text)}</button>
            ))}
        </div>
    );
}

export function CameraStatus({ compact = false }) {
    const tr = useTr();
    const { cameraEnabled } = useHandSettings();
    const { status, present } = useHandStatus();
    const label = tr(!cameraEnabled ? 'Управление руками выключено'
        : status === 'loading' ? 'Запускаю камеру…'
            : status === 'error' ? 'Ошибка камеры'
                : present ? 'Рука найдена' : 'Покажите ладонь камере');
    return (
        <div className={`camera-state ${cameraEnabled ? status : 'off'}${present ? ' present' : ''}${compact ? ' compact' : ''}`} role="status">
            <span className="dot" />
            <span className="camera-state-text">{label}</span>
        </div>
    );
}

function HandColumn() {
    const tr = useTr();
    const settings = useHandSettings();
    const { status, error } = useHandStatus();
    return (
        <section className="set-col">
            <h3 className="set-col-title"><Hand aria-hidden="true" />{tr('Управление руками')}</h3>
            <div className="set-camera">
                <CameraStatus />
                {settings.cameraEnabled
                    ? <button className="btn" onClick={() => setHandSettings({ cameraEnabled: false })}>{tr('Выключить камеру')}</button>
                    : <button className="btn btn-primary" onClick={() => setHandSettings({ cameraEnabled: true })}><Hand aria-hidden="true" />{tr('Включить камеру')}</button>}
            </div>
            {status === 'error' && (
                <div className="set-error">
                    <p>{tr(error)}</p>
                    <button className="btn btn-small" onClick={() => startTracker()}>{tr('Повторить')}</button>
                </div>
            )}
            <button className="btn set-warmup" onClick={() => openDialog('tutorial')}>
                <Dumbbell aria-hidden="true" />{tr('Разминка для рук')}<span className="set-warmup-sub">{tr('3 шага, 1 минута')}</span>
            </button>
            <Row icon={Gauge} title="Чувствительность" hint="Чем выше, тем меньше нужно двигать рукой. Высокая — если стоите далеко.">
                <Seg label="Чувствительность" value={settings.sensitivity} onChange={v => setHandSettings({ sensitivity: v })}
                    options={[['low', 'Низкая'], ['medium', 'Средняя'], ['high', 'Высокая']]} />
            </Row>
            <Row icon={Timer} title="Нажатие задержкой руки" hint="Сколько держать курсор на кнопке, чтобы она нажалась.">
                <Seg label="Нажатие задержкой руки" value={settings.dwellMs} onChange={v => setHandSettings({ dwellMs: v })}
                    options={[[0, 'Выкл'], [700, '0,7 с'], [1000, '1 с'], [1500, '1,5 с']]} />
            </Row>
            <Row icon={Magnet} title="Притягивание к кнопкам" hint="Курсор сам прилипает к ближайшей кнопке — легче попасть.">
                <Seg label="Притягивание к кнопкам" value={settings.magnet} onChange={v => setHandSettings({ magnet: v })}
                    options={[[true, 'Вкл'], [false, 'Выкл']]} />
            </Row>
            <Row icon={Video} title="Окно камеры">
                <Seg label="Окно камеры" value={settings.showPreview} onChange={v => setHandSettings({ showPreview: v })}
                    options={[[true, 'Показывать'], [false, 'Скрыть']]} />
            </Row>
            <p className="set-privacy">
                {tr('Видео с камеры обрабатывается только на этом компьютере и никуда не отправляется.')}{' '}
                {tr('Библиотека MediaPipe (Google) может отправлять обезличенную статистику работы.')}
            </p>
        </section>
    );
}

function ComfortColumn() {
    const tr = useTr();
    const lang = useLang();
    const prefs = usePrefs();
    return (
        <section className="set-col">
            <h3 className="set-col-title"><Accessibility aria-hidden="true" />{tr('Удобство')}</h3>
            <Row icon={Languages} title="Язык интерфейса">
                <Seg label="Язык интерфейса" value={lang} onChange={setLang} options={LANGS.map(l => [l.id, l.label])} />
            </Row>
            <Row icon={Type} title="Размер текста" hint="Крупнее — удобнее читать с задних парт.">
                <Seg label="Размер текста" value={prefs.text} onChange={v => setPrefs({ text: v })}
                    options={[['m', 'А', 'set-a1'], ['l', 'А+', 'set-a2'], ['xl', 'А++', 'set-a3']]} />
            </Row>
            <Row icon={Contrast} title="Контраст" hint="Высокий — сплошные панели и более яркий текст.">
                <Seg label="Контраст" value={prefs.contrast} onChange={v => setPrefs({ contrast: v })}
                    options={[['normal', 'Обычный'], ['high', 'Высокий']]} />
            </Row>
            <Row icon={Sparkles} title="Анимации" hint="«Меньше» — без движения на экране, если от него устают глаза.">
                <Seg label="Анимации" value={prefs.motion} onChange={v => setPrefs({ motion: v })}
                    options={[['auto', 'Обычные'], ['reduce', 'Меньше']]} />
            </Row>
            <Row icon={Volume2} title="Звуки" hint="Тихий щелчок при нажатии и мелодия за верный ответ.">
                <Seg label="Звуки" value={prefs.sound} onChange={v => setPrefs({ sound: v })}
                    options={[[true, 'Вкл'], [false, 'Выкл']]} />
            </Row>
        </section>
    );
}

export function SettingsDialog() {
    const tr = useTr();
    const open = useDialog() === 'settings';
    const titleId = useId();
    const boxRef = useRef(null);

    useEffect(() => {
        if (!open) return;
        const before = document.activeElement;
        boxRef.current?.querySelector('.set-close')?.focus();
        const onKey = (e) => { if (e.key === 'Escape') closeDialog(); };
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('keydown', onKey);
            before?.focus?.();
        };
    }, [open]);

    if (!open) return null;
    return (
        <div className="set-backdrop hand-ui" onClick={e => { if (e.target === e.currentTarget) closeDialog(); }}>
            <div ref={boxRef} className="set-dialog panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
                <header className="set-head">
                    <span className="set-head-ico"><Settings aria-hidden="true" /></span>
                    <h2 id={titleId}>{tr('Настройки')}</h2>
                    <button className="btn btn-icon set-close" onClick={closeDialog} aria-label={tr('Закрыть')}><X aria-hidden="true" /></button>
                </header>
                <div className="set-body">
                    <HandColumn />
                    <ComfortColumn />
                </div>
            </div>
        </div>
    );
}
