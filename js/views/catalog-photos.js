import { photoUrl } from "../services/booking-service.js?v=30";

export function catalogPhotos(room) {
  return (room.foto_paths || []).map(photoUrl).filter(Boolean);
}
