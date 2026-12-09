export type MapTheme = 'classic' | 'cyberpunk' | 'gta6';
export type Role = 'owner' | 'editor' | 'viewer';
export type PlaceStatus = 'planned' | 'visited';
export type ViewMode = 'map' | 'list';

export type Category =
  | 'landmark'
  | 'park'
  | 'museum'
  | 'food'
  | 'culture'
  | 'viewpoint'
  | 'walk'
  | 'shopping'
  | 'event'
  | 'other';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt?: string;
}

export interface MapOwner {
  id: string;
  name: string;
  avatarColor: string;
}

export interface MapCounts {
  places: number;
  visited: number;
  planned: number;
  events: number;
  members: number;
}

export interface MapSummary {
  id: string;
  title: string;
  description: string;
  emoji: string;
  role: Role;
  shareCode?: string;
  owner: MapOwner;
  counts: MapCounts;
  createdAt: string;
  updatedAt: string;
}

export interface MapMember extends User {
  role: Role;
}

export interface Place {
  id: string;
  mapId: string;
  name: string;
  description: string;
  category: Category;
  status: PlaceStatus;
  address: string;
  lat: number;
  lng: number;
  eventAt: string | null;
  rating: number | null;
  createdBy: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface MapDetail {
  map: MapSummary & { members: MapMember[] };
  places: Place[];
}

export interface PlaceInput {
  name: string;
  description: string;
  category: Category;
  status: PlaceStatus;
  address: string;
  lat: number;
  lng: number;
  eventAt: string | null;
  rating: number | null;
}

export interface MapInput {
  title: string;
  description: string;
  emoji: string;
}

export type FilterKey = 'all' | 'planned' | 'visited' | 'event';
