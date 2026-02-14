import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  doc,
  getDoc,
  setDoc,
  writeBatch,
  deleteField,
  collection,
  query,
  where,
  collectionData
} from '@angular/fire/firestore';
import { Employee } from './employee.service';
import { Training } from '../models/training.model';
import { Observable } from 'rxjs';
export interface EmployeeTrainingRow {
  id?: string;
  employeeDocId: string;
  trainingId: string;
  trainingName: string;
  totalTimeSeconds: number;
  lastClockIn?: number;
  updatedAt?: number;
}
@Injectable({ providedIn: 'root' })
export class EmployeeTrainingService {
  private firestore = inject(Firestore);

  private docId(employeeDocId: string, trainingId: string) {
    return `${employeeDocId}__${trainingId}`;
  }

  async clockInTraining(training: Training, employees: Employee[]): Promise<void> {
    const now = Date.now();
    const batch = writeBatch(this.firestore);

    for (const emp of employees) {
      if (!emp.id) continue;

      const id = this.docId(emp.id, training.id!);
      const ref = doc(this.firestore, `employeeTraining/${id}`);

      // setDoc with merge lets us create if missing
      batch.set(
        ref,
        {
          employeeDocId: emp.id,
          trainingId: training.id,
          employeeId: emp.employeeId,
          employeeName: emp.name,
          trainingName: training.name,
          totalTimeSeconds: emp.totalTimeSeconds ?? 0, // safe default (not required)
          lastClockIn: now,
          updatedAt: now
        },
        { merge: true }
      );
    }

    await batch.commit();
  }

  async clockOutTraining(trainingId: string, employeeDocIds: string[]): Promise<void> {
    const now = Date.now();
    const batch = writeBatch(this.firestore);

    for (const empDocId of employeeDocIds) {
      const id = this.docId(empDocId, trainingId);
      const ref = doc(this.firestore, `employeeTraining/${id}`);

      const snap = await getDoc(ref);
      if (!snap.exists()) continue;

      const data = snap.data() as any;

      const lastClockIn: number | null | undefined = data.lastClockIn;
      const totalTimeSeconds: number = data.totalTimeSeconds ?? 0;

      if (lastClockIn == null) continue;

      const elapsed = Math.max(0, Math.floor((now - lastClockIn) / 1000));
      const newTotal = totalTimeSeconds + elapsed;

      batch.update(ref, {
        totalTimeSeconds: newTotal,
        lastClockIn: deleteField(), // cleaner than null
        updatedAt: now
      });
    }

    await batch.commit();
  }

  getByEmployeeDocId(employeeDocId: string): Observable<EmployeeTrainingRow[]> {
    const ref = collection(this.firestore, 'employeeTraining');
    const q = query(ref, where('employeeDocId', '==', employeeDocId));
    return collectionData(q, { idField: 'id' }) as Observable<EmployeeTrainingRow[]>;
  }

  getActiveClocks(): Observable<EmployeeTrainingRow[]> {
  const ref = collection(this.firestore, 'employeeTraining');
  const q = query(ref, where('lastClockIn', '!=', null));
  return collectionData(q, { idField: 'id' }) as Observable<EmployeeTrainingRow[]>;
}
}
