'use client';

import { useLayoutEffect, useRef, useState, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { format, parseISO } from 'date-fns';
import { BSRealtyAvatar } from '@bsrealtyllc/design-system';
import MaskIcon from '@/components/ui/MaskIcon';
import { api } from '@/lib/api';
import type { DayItem } from '../dayItems';
import type { MeetingEvent } from '../meetingsApi';
import { calendarEventsApi } from '../calendarEventsApi';
import { profilePhotoUrl } from '../profilePhoto';
import { useCopyLink } from '../useCopyLink';
import { useEmployeeDirectory } from '../useEmployeeDirectory';

// Figma "container" (node 2762:29195): details of one meeting / event /
// holiday, opened by clicking its chip on the month grid. Floats next to the
// chip and follows it while the page scrolls; closes on a click outside,
// Escape, or when the chip scrolls out of view.

// Header icon chip per kind — the same colour family as the chip itself.
const ICON_CHIP: Record<DayItem['kind'], { background: string; color: string }> = {
    meeting: { background: 'bg-(--success-light)', color: 'var(--success-normal)' },
    event: { background: 'bg-(--blue-dark-light)', color: 'var(--blue-dark-normal)' },
    holiday: { background: 'bg-(--warm-ember-light)', color: 'var(--warm-ember-dark)' },
};

/** Space between the chip and the popover, and from the viewport edges */
const GAP = 8;

/** Below Tailwind's md: centre the popover instead of floating it beside the chip */
const CENTRED_QUERY = '(max-width: 767.98px)';

/**
 * Derives a human-readable meeting code from the LiveKit room name.
 * "mtg-xxxxxxxx-xxxx-..." → "xxx-xxxx-xxx" (first 10 hex chars, formatted).
 */
function meetingCode(roomName: string | null | undefined): string | null {
    if (!roomName) return null;
    // Strip "mtg-" prefix, remove dashes, take first 10 hex chars
    const hex = roomName.replace(/^mtg-/, '').replace(/-/g, '').slice(0, 10).toLowerCase();
    if (hex.length < 10) return null;
    return `${hex.slice(0, 3)}-${hex.slice(3, 7)}-${hex.slice(7, 10)}`;
}

/** Date and time, split so the time can't break across lines.
 *  Figma format: "Friday, Nov 15, 2026" + "12:00PM-4:00PM" ("All day" for holidays). */
function whenLabel(dayItem: DayItem) {
    if (dayItem.kind === 'holiday') {
        return { date: format(parseISO(dayItem.item.holiday_date), 'EEEE, MMM d, yyyy'), time: 'All day' };
    }
    const start = new Date(dayItem.start);
    const end = new Date(dayItem.end);
    return { date: format(start, 'EEEE, MMM d, yyyy'), time: `${format(start, 'h:mma')}-${format(end, 'h:mma')}` };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-(--space-8)">
            <h3 className="text-(length:--label-lg-size) leading-(--label-lg-leading) font-semibold text-(--gray-darker)">
                {title}
            </h3>
            {children}
        </section>
    );
}

/** Small action icon in the header (edit / delete / close) */
function HeaderAction({ icon, label, color, onClick }: { icon: string; label: string; color: string; onClick?: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className="p-(--space-4) -m-(--space-4) flex items-center justify-center rounded-(--radius-full) cursor-pointer transition-colors hover:bg-(--blue-sky-light) focus-visible:bg-(--blue-sky-light)"
        >
            <MaskIcon src={icon} size={16} color={color} />
        </button>
    );
}

interface ItemDetailsPopoverProps {
    dayItem: DayItem;
    /** The clicked chip — the popover is placed next to it and follows it on scroll */
    anchor: HTMLElement;
    onClose: () => void;
    /** Open the item in its modal for editing. Not shown for holidays. */
    onEdit?: () => void;
    /** Ask to delete the item (opens the confirm popup). Not shown for holidays. */
    onDelete?: () => void;
    /** Show Edit and Delete. False for users who may not change this item (holidays never show them). */
    canModify?: boolean;
    /** Called with join token + url when user clicks "Join meeting" on an active LiveKit room. */
    onJoin?: (token: string, url: string, meeting: MeetingEvent, inLobby: boolean) => void;
    /** Called with join token + url when user clicks "Join event" on an online calendar event. */
    onJoinEvent?: (token: string, url: string) => void;
}

export default function ItemDetailsPopover({ dayItem, anchor, onClose, onEdit, onDelete, canModify = true, onJoin, onJoinEvent }: ItemDetailsPopoverProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
    const { employees } = useEmployeeDirectory();
    const { copied, copyError, copy } = useCopyLink();

    const [joining, setJoining] = useState(false);
    const [joinError, setJoinError] = useState('');

    const handleJoin = async () => {
        if (dayItem.kind !== 'meeting') return;
        setJoining(true);
        setJoinError('');
        try {
            const data = await api.get<{ token: string; url: string; room: string; inLobby: boolean }>(
                `/google/meetings/${dayItem.item.id}/join`
            );
            onJoin?.(data.token, data.url, dayItem.item, data.inLobby ?? false);
        } catch (err: any) {
            setJoinError(err.message ?? 'Failed to join meeting');
        } finally {
            setJoining(false);
        }
    };

    const handleJoinEvent = async () => {
        if (dayItem.kind !== 'event') return;
        setJoining(true);
        setJoinError('');
        try {
            const data = await calendarEventsApi.join(dayItem.item.id);
            onJoinEvent?.(data.token, data.url);
        } catch (err: any) {
            setJoinError(err.message ?? 'Failed to join event');
        } finally {
            setJoining(false);
        }
    };

    // Right of the chip if it fits, otherwise left; top-aligned, kept on screen.
    // Re-run on scroll/resize so the popover stays next to its chip.
    // Centred instead on phones (no room beside a chip). Desktop is unchanged.
    useLayoutEffect(() => {
        const place = () => {
            const panel = panelRef.current;
            if (!panel) return;
            if (window.matchMedia(CENTRED_QUERY).matches) {
                const { width, height } = panel.getBoundingClientRect();
                setPosition({
                    top: Math.max(GAP, (window.innerHeight - height) / 2),
                    left: Math.max(GAP, (window.innerWidth - width) / 2),
                });
                return;
            }
            const chip = anchor.getBoundingClientRect();
            if (chip.bottom < 0 || chip.top > window.innerHeight) {
                onClose(); // chip scrolled out of view
                return;
            }
            const { width, height } = panel.getBoundingClientRect();
            const fitsRight = chip.right + GAP + width <= window.innerWidth - GAP;
            const left = fitsRight ? chip.right + GAP : Math.max(GAP, chip.left - GAP - width);
            const top = Math.min(Math.max(GAP, chip.top), window.innerHeight - GAP - height);
            setPosition({ top: Math.max(GAP, top), left });
        };

        // Capture phase catches scrolling in any container (the app scrolls
        // inside its main area, not the window). Scrolling inside the popover
        // itself is ignored.
        const onScroll = (event: Event) => {
            if (panelRef.current?.contains(event.target as Node)) return;
            place();
        };

        place();
        window.addEventListener('scroll', onScroll, true);
        window.addEventListener('resize', place);
        // Phones: content grows after it opens (attendees load), which moves a centred panel
        const observer = new ResizeObserver(() => {
            if (window.matchMedia(CENTRED_QUERY).matches) place();
        });
        if (panelRef.current) observer.observe(panelRef.current);
        return () => {
            window.removeEventListener('scroll', onScroll, true);
            window.removeEventListener('resize', place);
            observer.disconnect();
        };
    }, [anchor, onClose]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    if (typeof document === 'undefined') return null;

    const chip = ICON_CHIP[dayItem.kind];
    const when = whenLabel(dayItem);
    const description = dayItem.kind === 'holiday' ? dayItem.item.message : dayItem.description;
    const meetLink = dayItem.kind === 'holiday' ? null : dayItem.item.meet_link ?? null;
    const location = dayItem.kind === 'event' && dayItem.item.event_type === 'in-person' ? dayItem.item.location : null;
    const attendeeEmails = dayItem.kind === 'holiday' ? [] : (Array.isArray(dayItem.item.attendees) ? dayItem.item.attendees : []);
    const isMeeting = dayItem.kind === 'meeting';
    const isOnlineEvent = dayItem.kind === 'event' && dayItem.item.event_type === 'online';
    const code = isMeeting ? meetingCode(dayItem.item.livekit_room_name) : null;

    return createPortal(
        // Full-screen layer: catches the click outside to close. Transparent on
        // desktop; dimmed on phones, where the popover is centred like a modal.
        <div className="fixed inset-0 z-(--calendar-popover-z) max-md:bg-black/35" onClick={onClose}>
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="item-details-title"
                onClick={(e) => e.stopPropagation()}
                style={position ?? { visibility: 'hidden' }}
                className="calendar-details fixed w-(--calendar-details-width) max-w-[calc(100vw-var(--space-24))] max-h-[calc(100dvh-var(--space-16))] overflow-y-auto p-(--space-16) flex flex-col gap-(--space-16) bg-(--soft-white-light) rounded-(--radius-md) shadow-(--shadow-popover)"
            >
                {/* Header: icon, title + when, actions */}
                <div className="flex items-start justify-between gap-(--space-8)">
                    <div className="flex min-w-0 gap-(--space-8)">
                        <span className={`size-(--calendar-day-drawer-control-size) shrink-0 flex items-center justify-center rounded-(--radius-xs) ${chip.background}`}>
                            <MaskIcon src="/icons/calendar.svg" size={20} color={chip.color} />
                        </span>
                        <div className="flex min-w-0 flex-col">
                            <h2 id="item-details-title" className="text-(length:--label-lg-size) leading-(--label-lg-leading) font-semibold text-(--neutral-normal)">
                                {dayItem.title}
                            </h2>
                            <span className="text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--gray-dark-hover)">
                                {when.date}, <span className="whitespace-nowrap">{when.time}</span>
                            </span>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-(--space-16)">
                        {dayItem.kind !== 'holiday' && canModify && (
                            <>
                                <HeaderAction icon="/icons/edit.svg" label="Edit" color="var(--neutral-normal)" onClick={onEdit} />
                                <HeaderAction icon="/icons/trash.svg" label="Delete" color="var(--error-normal)" onClick={onDelete} />
                            </>
                        )}
                        <HeaderAction icon="/icons/cross-outline.svg" label="Close" color="var(--neutral-normal)" onClick={onClose} />
                    </div>
                </div>

                {/* Join meeting — always available, room is created on demand */}
                {(isMeeting || isOnlineEvent) && (
                    <div className="flex flex-col gap-(--space-8)">
                        <button
                            type="button"
                            onClick={isMeeting ? handleJoin : handleJoinEvent}
                            disabled={joining}
                            className="button button--primary button--xs calendar-button-pill self-start"
                        >
                            {joining ? 'Joining…' : isMeeting ? 'Join meeting' : 'Join event'}
                        </button>
                        {/* Shareable guest link — anyone with this URL can enter the lobby */}
                        {isMeeting && (
                            <div className="flex items-center gap-(--space-8)">
                                <span className="text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--gray-dark-hover)">
                                    Share link
                                </span>
                                <button
                                    type="button"
                                    onClick={() => copy(typeof window !== 'undefined' ? `${window.location.origin}/join/${dayItem.item.id}` : '')}
                                    className="flex items-center gap-(--space-4) px-(--space-8) py-(--space-4) text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--blue-dark-normal) hover:text-(--blue-dark-hover) rounded-(--radius-xs) hover:bg-(--blue-dark-light) transition-colors"
                                >
                                    <MaskIcon src="/icons/copy.svg" size={13} color="currentColor" />
                                    {copied ? 'Copied!' : 'Copy meeting link'}
                                </button>
                            </div>
                        )}
                        {code && (
                            <div className="flex items-center gap-(--space-8)">
                                <span className="text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--gray-dark-hover)">
                                    Meeting code: <span className="font-mono tracking-widest text-(--neutral-normal)">{code}</span>
                                </span>
                                <HeaderAction icon="/icons/copy.svg" label="Copy meeting code" color="var(--gray-dark-hover)" onClick={() => copy(code)} />
                            </div>
                        )}
                        {joinError && (
                            <p className="text-(length:--label-sm-size) leading-(--label-sm-leading) text-(--error-normal)" role="alert">{joinError}</p>
                        )}
                    </div>
                )}

                {(description || meetLink || location || attendeeEmails.length > 0) && (  // meetLink = external video URL on calendar events
                    <div className="flex flex-col gap-(--space-12)">
                        {description && (
                            <section className="flex flex-col">
                                <h3 className="text-(length:--label-lg-size) leading-(--label-lg-leading) font-semibold text-(--gray-darker)">Description</h3>
                                <p className="text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--gray-dark-hover)">{description}</p>
                            </section>
                        )}

                        {meetLink && (
                            <Section title="Video-conference URL">
                                <a
                                    href={meetLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="button button--primary button--xs calendar-button-pill self-start"
                                >
                                    Join video call
                                </a>
                                <div className="flex items-center justify-between gap-(--space-8)">
                                    <span className="truncate text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--gray-dark-hover)">
                                        {meetLink.replace(/^https?:\/\//, '')}
                                    </span>
                                    <span className="flex shrink-0 items-center gap-(--space-4)">
                                        {copied && (
                                            <span className="text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--success-normal)">Copied</span>
                                        )}
                                        <HeaderAction icon="/icons/copy.svg" label="Copy link" color="var(--gray-dark-hover)" onClick={() => copy(meetLink)} />
                                    </span>
                                </div>
                                {copyError && (
                                    <p className="text-(length:--label-sm-size) leading-(--label-sm-leading) text-(--error-normal)" role="alert">{copyError}</p>
                                )}
                            </Section>
                        )}

                        {location && (
                            <Section title="Location">
                                <span className="flex items-center gap-(--space-8) text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--gray-dark-hover)">
                                    <MaskIcon src="/icons/map-pin.svg" size={16} color="var(--gray-dark-hover)" />
                                    {location}
                                </span>
                            </Section>
                        )}

                        {attendeeEmails.length > 0 && (
                            <Section title={`Attendees (${attendeeEmails.length})`}>
                                {/* Figma: rows stacked with no gap */}
                                <ul className="flex flex-col">
                                    {attendeeEmails.map(email => {
                                        const employee = employees.find(e => e.email.toLowerCase() === email.toLowerCase());
                                        const name = employee?.name ?? email;
                                        return (
                                            <li key={email} className="flex items-center gap-[calc(var(--space-8)+var(--space-2))] px-(--space-12) py-(--space-8)">
                                                <BSRealtyAvatar size="sm" name={name} src={profilePhotoUrl(employee?.profile_picture)} />
                                                <span className="flex min-w-0 flex-col">
                                                    <span className="truncate text-(length:--body-md-size) leading-(--body-md-leading) font-medium text-(--neutral-normal)">{name}</span>
                                                    {employee && (
                                                        <span className="truncate text-(length:--body-sm-size) leading-(--body-sm-leading) text-(--neutral-light-dark-active)">{email}</span>
                                                    )}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </Section>
                        )}
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
}
