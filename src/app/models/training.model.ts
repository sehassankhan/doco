export interface Training {
  id?: string;           // Firestore document ID
  name: string;          // "Chest Day", "Angular Basics", etc.
  totalTimeSeconds: number; // accumulated time
  createdAt: number;     // timestamp
  updatedAt: number;     // timestamp
}
