'use client';

import { format, parseISO } from 'date-fns';
import { DAY_ITEM_CARD_BACKGROUND, formatTimeRange, type DayItem } from '../dayItems';
import Button from '@/components/ui/Button/Button';
import MaskIcon from '@/components/ui/MaskIcon';
import CalendarSideDrawer from './CalendarSideDrawer';

// Figma "+2more" (node 2852:19417): everything on one day, opened from a
// cell's "+N more".

interface DayEventsDrawerProps {
    /** "YYYY-MM-DD" */
    dateKey: string;
    items: DayItem[];
    onClose: () => void;
    /** Open the details popover for an item (same as clicking a chip on the grid). */
    onItemClick?: (dayItem: DayItem, anchor: HTMLElement) => void;
    /** Admins only. Phones only: there the cell's tap opens this drawer, and the grid has no "+". */
    onCreateEvent?: () => void;
}

export default function DayEventsDrawer({ dateKey, items, onClose, onItemClick, onCreateEvent }: DayEventsDrawerProps) {
    return (
        <CalendarSideDrawer
            icon="/icons/calendar.svg"
            iconBackground="bg-(--info-light)"
            iconColor="var(--info-normal)"
            title={`Events on ${format(parseISO(dateKey), 'EEE, MMM d')}`}
            onClose={onClose}
        >
            <ul className="flex flex-col gap-(--space-12)">
                {items.map(dayItem => (
                    <li key={dayItem.key}>
                        <button
                            type="button"
                            className={`w-full text-left flex flex-col p-(--space-12) rounded-(--radius-md) ${DAY_ITEM_CARD_BACKGROUND[dayItem.kind]} ${onItemClick ? 'cursor-pointer hover:brightness-95 transition-[filter]' : ''}`}
                            onClick={onItemClick ? (e) => onItemClick(dayItem, e.currentTarget) : undefined}
                        >
                            {/* Holidays are all-day: Figma shows only the name */}
                            {dayItem.kind !== 'holiday' && (
                                <span className="text-(length:--label-sm-size) leading-(--label-sm-leading) font-medium text-(--gray-dark-active)">
                                    {formatTimeRange(dayItem.start, dayItem.end)}
                                </span>
                            )}
                            <span className="text-(length:--body-md-size) leading-(--body-md-leading) font-medium text-(--neutral-normal)">
                                {dayItem.title}
                            </span>
                            {dayItem.description && (
                                <span className="text-(length:--label-md-size) leading-(--label-md-leading) font-medium text-(--gray-dark-hover)">
                                    {dayItem.description}
                                </span>
                            )}
                        </button>
                    </li>
                ))}
            </ul>

            {/* Not in Figma (desktop has the cell's "+"); wrapper hides it, since .button sets display */}
            {onCreateEvent && (
                <div className="md:hidden mt-auto">
                    <Button
                        size="small"
                        className="calendar-button-small w-full"
                        leftIcon={<MaskIcon src="/icons/plus.svg" size={16} />}
                        onClick={onCreateEvent}
                    >
                        Create event
                    </Button>
                </div>
            )}
        </CalendarSideDrawer>
    );
}
