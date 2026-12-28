import { photoUrl } from "../services/booking-service.js?v=24";

export function catalogPhotos(room) {
  return (room.foto_paths || []).map(photoUrl).filter(Boolean);
}
