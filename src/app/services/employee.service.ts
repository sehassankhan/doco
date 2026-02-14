import { inject, Injectable } from '@angular/core';
import { Firestore, collection, collectionData, doc, updateDoc, getDocs, query, where, addDoc, writeBatch, getDoc, docData } from '@angular/fire/firestore';
import { Observable } from 'rxjs';

export interface Employee {
  id?: string;
  employeeId: string;       // Business employee ID (DC-1001 etc)
  name: string;
  department: string;
  totalTimeSeconds: number;
  lastClockIn?: number; // optional (clocked in if present)
}

@Injectable({
  providedIn: 'root'
})
export class EmployeeService {

  private employeesCollection;
 private firestore = inject(Firestore);

  constructor() {
    this.employeesCollection = collection(this.firestore, 'employees');
  }
 

  async addEmployeeIfNotExists(employee: Employee) {
    const employeesRef = collection(this.firestore, 'employees');

    const q = query(
      employeesRef,
      where('employeeId', '==', employee.employeeId)
    );

    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      await addDoc(employeesRef, {
        ...employee,
        totalTimeSeconds: 0,
        lastClockIn: null
      });
    }
  }

  async bulkAddEmployees(employees: Employee[]) {
    for (const emp of employees) {
      await this.addEmployeeIfNotExists(emp);
    }
  }
  getEmployees(): Observable<Employee[]> {
    return collectionData(this.employeesCollection, { idField: 'id' }) as Observable<Employee[]>;
  }
 getEmployeeByDocId(docId: string): Observable<Employee> {
    const ref = doc(this.firestore, `employees/${docId}`);
    return docData(ref, { idField: 'id' }) as Observable<Employee>;
  }
   async clockIn(employeeDocIds: string[]): Promise<void> {
    const now = Date.now();
    const batch = writeBatch(this.firestore);

    for (const id of employeeDocIds) {
      const ref = doc(this.firestore, `employees/${id}`);
      batch.update(ref, { lastClockIn: now });
    }

    await batch.commit();
  }

  async clockOut(employeeDocIds: string[]): Promise<void> {
    const now = Date.now();
    const batch = writeBatch(this.firestore);

    for (const id of employeeDocIds) {
      const ref = doc(this.firestore, `employees/${id}`);
      const snap = await getDoc(ref);

      if (!snap.exists()) continue;

      const data = snap.data() as any;

      const lastClockIn: number | undefined = data.lastClockIn;
      const totalTimeSeconds: number = data.totalTimeSeconds ?? 0;

      // If not clocked in, skip safely
      if (lastClockIn == null) continue;

      const elapsedSeconds = Math.max(0, Math.floor((now - lastClockIn) / 1000));
      const newTotal = totalTimeSeconds + elapsedSeconds;

      // IMPORTANT: Use deleteField() if you prefer removing the field
      // For simplicity here: set to null
      batch.update(ref, {
        totalTimeSeconds: newTotal,
        lastClockIn: null
      });

    }
        await batch.commit();

  }

}
