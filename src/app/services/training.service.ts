import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Training } from '../models/training.model';
import { Firestore, collection, collectionData, addDoc, doc, updateDoc } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root',
})
export class TrainingService {
   private trainingsCollection;

  constructor(private firestore: Firestore) {
    this.trainingsCollection = collection(this.firestore, 'trainings');
  }

  getTrainings(): Observable<Training[]> {
    return collectionData(this.trainingsCollection, {
      idField: 'id',
    }) as Observable<Training[]>;
  }

  addTraining(name: string): Promise<void> {
    const now = Date.now();
    return addDoc(this.trainingsCollection, {
      name,
      totalTimeSeconds: 0,
      createdAt: now,
      updatedAt: now,
    }).then(() => {});
  }

  updateTrainingTime(trainingId: string, totalTimeSeconds: number): Promise<void> {
    const trainingDoc = doc(this.firestore, `trainings/${trainingId}`);
    return updateDoc(trainingDoc, {
      totalTimeSeconds,
      updatedAt: Date.now(),
    });
  }
}
