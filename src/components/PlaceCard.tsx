import { useState, type MouseEvent } from 'react';
import {
  Calendar,
  Check,
  Clock,
  MapPin,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import { categoryMeta } from '../lib/categories';
import { formatEventDate, isEventPast } from '../lib/dates';
import { staticTileUrl } from '../lib/geo';
import type { MapTheme, Place } from '../types';

interface PlaceCardProps {
  place: Place;
  variant: 'compact' | 'grid';
  theme: MapTheme;
  canEdit: boolean;
  selected?: boolean;
  onSelect: (place: Place) => void;
  onEdit: (place: Place) => void;
  onToggle: (place: Place) => void;
  onDelete: (place: Place) => void;
  onShowOnMap?: (place: Place) => void;
}

export function PlaceCard({
  place,
  variant,
  theme,
  canEdit,
  selected = false,
  onSelect,
  onEdit,
  onToggle,
  onDelete,
  onShowOnMap,
}: PlaceCardProps) {
  const meta = categoryMeta(place.category);
  const Icon = meta.Icon;
  const visited = place.status === 'visited';
  const [broken, setBroken] = useState(false);
  const stop = (event: MouseEvent) => event.stopPropagation();

  const categoryChip = (
    <span className="cat-chip" style={{ ['--cat' as string]: meta.color }}>
      <Icon size={12} />
      {meta.short}
    </span>
  );

  const statusChip = (
    <span className={`status-chip ${visited ? 'status-chip--visited' : 'status-chip--planned'}`}>
      {visited ? <Check size={12} /> : <Clock size={12} />}
      {visited ? 'Посещено' : 'В планах'}
    </span>
  );

  const rating = place.rating ? (
    <span className="rating" title={`Оценка ${place.rating} из 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          size={12}
          className={value <= place.rating! ? 'is-filled' : ''}
          fill={value <= place.rating! ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  ) : null;

  const eventLine = place.eventAt ? (
    <span className={`meta-line ${isEventPast(place.eventAt) && !visited ? 'is-past' : ''}`}>
      <Calendar size={12} />
      {formatEventDate(place.eventAt)}
    </span>
  ) : null;

  if (variant === 'compact') {
    return (
      <article
        className={`place-card place-card--compact ${selected ? 'is-selected' : ''} ${
          visited ? 'is-visited' : ''
        }`}
        onClick={() => onSelect(place)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelect(place);
          }
        }}
        tabIndex={0}
        role="button"
        aria-label={`${place.name}. ${visited ? 'Посещено' : 'В планах'}`}
      >
        <span className="place-card__stripe" />
        <span className="place-card__icon" style={{ ['--cat' as string]: meta.color }}>
          <Icon size={17} />
        </span>
        <div className="place-card__body">
          <div className="place-card__row">
            <h4>{place.name}</h4>
            {visited ? <Check size={14} className="place-card__check" /> : null}
          </div>
          {place.description ? <p className="place-card__desc">{place.description}</p> : null}
          <div className="place-card__meta">
            {eventLine}
            {!eventLine && place.address ? (
              <span className="meta-line">
                <MapPin size={12} />
                {place.address}
              </span>
            ) : null}
            {rating}
          </div>
        </div>
        {canEdit ? (
          <button
            className="icon-btn place-card__edit"
            onClick={(event) => {
              stop(event);
              onEdit(place);
            }}
            title="Редактировать"
            aria-label={`Редактировать ${place.name}`}
          >
            <Pencil size={14} />
          </button>
        ) : null}
      </article>
    );
  }

  return (
    <article className={`place-card place-card--grid ${visited ? 'is-visited' : ''}`}>
      <div className={`place-card__cover ${broken ? 'is-broken' : ''}`} data-theme={theme}>
        {!broken ? (
          <img
            src={staticTileUrl(place.lat, place.lng, 13, theme)}
            alt=""
            loading="lazy"
            draggable={false}
            onError={() => setBroken(true)}
          />
        ) : (
          <Icon size={38} />
        )}
        <div className="place-card__cover-shade" />
        <div className="place-card__cover-top">
          {categoryChip}
          {statusChip}
        </div>
        {place.eventAt ? (
          <div className="place-card__date">
            <Calendar size={12} />
            {formatEventDate(place.eventAt)}
          </div>
        ) : null}
      </div>

      <div className="place-card__content">
        <h4>
          {place.name}
          {visited ? <Check size={15} className="place-card__check" /> : null}
        </h4>
        {place.description ? <p className="place-card__desc">{place.description}</p> : null}
        <div className="place-card__meta">
          {place.address ? (
            <span className="meta-line">
              <MapPin size={12} />
              {place.address}
            </span>
          ) : null}
          {rating}
        </div>

        <div className="place-card__actions">
          {onShowOnMap ? (
            <button className="chip-btn" onClick={() => onShowOnMap(place)}>
              <MapPin size={13} /> На карте
            </button>
          ) : null}
          {canEdit ? (
            <>
              <button className="chip-btn" onClick={() => onToggle(place)}>
                {visited ? <Clock size={13} /> : <Check size={13} />}
                {visited ? 'В план' : 'Посетил'}
              </button>
              <button className="chip-btn" onClick={() => onEdit(place)}>
                <Pencil size={13} /> Изменить
              </button>
              <button
                className="chip-btn chip-btn--danger"
                onClick={() => onDelete(place)}
                title="Удалить место"
                aria-label={`Удалить ${place.name}`}
              >
                <Trash2 size={13} />
              </button>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}
