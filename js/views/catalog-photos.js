import { photoUrl } from "../services/booking-service.js?v=14";

const demoPhotos = {
  kamar_01: ["1775595224323-94a84b9be802", "zq3NlBqPTGA", "Jessica Martins"],
  kamar_02: ["1721739232545-3a4f76502eb9", "OJUtBKwGdpM", "Lisa Anna"],
  kamar_03: ["1652716279221-439c33c3b835", "l6hYyYLr8XQ", "Raquel Fereshetian"],
  kamar_04: ["1669014386196-334283cc2c4a", "R8w8azE12BQ", "Andrea Davis"],
  kamar_05: ["1722764375846-3ca8391146cd", "B_m8M68dFIk", "Lisa Anna"],
  kamar_06: ["1721738861097-ea6637bd5063", "MjjCUeiZMdY", "Alex Tyson"]
};

export function catalogPhotos(room) {
  const urls = room.foto_paths?.map(photoUrl).filter(Boolean) || [];
  if (urls.length || room.foto_ilustrasi === false || !demoPhotos[room.id]) return { urls };
  const [imageId, pageId, author] = demoPhotos[room.id];
  return {
    urls: [`https://images.unsplash.com/photo-${imageId}?auto=format&fit=crop&w=960&q=80`],
    source: `https://unsplash.com/photos/${pageId}`,
    author
  };
}
