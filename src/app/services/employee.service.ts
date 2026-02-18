import { inject, Injectable } from '@angular/core';
import { Firestore, collection, collectionData, doc, updateDoc, getDocs, query, where, addDoc, writeBatch, getDoc, docData, QueryDocumentSnapshot, DocumentData, orderBy, startAfter, limit } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
export type EmployeeStatus = 'active' | 'inactive';

export interface Employee {
  id?: string;
  employeeId: string;       // Business employee ID (DC-1001 etc)
  name: string;
  department: string;
  totalTimeSeconds: number;
  lastClockIn?: number; // optional (clocked in if present)
  status: EmployeeStatus; // NEW

}

export interface EmployeeQuery {
  status: 'all' | 'active' | 'inactive';
  search: string; // name or employeeId
  searchBy: 'name' | 'employeeId';
}
export type EmployeeCursor = QueryDocumentSnapshot<DocumentData> | null;

export interface EmployeePage {
  employees: Employee[];
  nextCursor: EmployeeCursor;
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


   // ✅ Daily sheet contains ONLY ACTIVE employees
  async syncEmployeesFromSheet(activeEmployeesFromSheet: Array<Pick<Employee, 'employeeId' | 'name' | 'department' | 'status'>>): Promise<void> {
    const now = Date.now();
    const syncId = new Date().toISOString().slice(0, 10); // e.g. 2026-02-16

    // 1) Load all existing employees once
    const employeesRef = collection(this.firestore, 'employees');
    const existingSnap = await getDocs(employeesRef);

    // Map existing by employeeId for quick lookup
    const existingByEmployeeId = new Map<string, { docId: string; data: any }>();
    for (const d of existingSnap.docs) {
      const data = d.data() as any;
      const empId = String(data.employeeId ?? '').trim();
      if (empId) existingByEmployeeId.set(empId, { docId: d.id, data });
    }

    // 2) Build a set of ACTIVE employeeIds from sheet
    const activeIds = new Set(
      activeEmployeesFromSheet
        .map(e => String(e.employeeId ?? '').trim())
        .filter(Boolean)
    );

    // 3) Batch updates/inserts
    const batch = writeBatch(this.firestore);

    // 3a) Upsert ACTIVE employees from sheet
    for (const emp of activeEmployeesFromSheet) {
      const employeeId = String(emp.employeeId ?? '').trim();
      if (!employeeId) continue;

      const payload = {
        employeeId,
        employeeIdLower: employeeId.toLowerCase(),   // NEW
        name: String(emp.name ?? '').trim(),
        nameLower: String(emp.name ?? '').toLowerCase(), // FIXED
        department: String(emp.department ?? '').trim(),
        status: (emp.status ?? 'active') as EmployeeStatus,
        lastSyncedAt: now,
        lastSyncId: syncId,
        updatedAt: now,
      };

      const existing = existingByEmployeeId.get(employeeId);

      if (existing) {
        // Update profile/status only — keep history fields intact
        batch.update(doc(this.firestore, `employees/${existing.docId}`), payload);
      } else {
        // Create new employee (initialize tracking fields)
        const newRef = doc(collection(this.firestore, 'employees')); // generate doc id
        batch.set(newRef, {
          ...payload,
          totalTimeSeconds: 0,
          lastClockIn: null,
          createdAt: now,
        });
      }
    }

    // 3b) Mark anyone NOT in sheet as inactive (keep history)
    for (const [employeeId, existing] of existingByEmployeeId.entries()) {
      if (!activeIds.has(employeeId)) {
        // Only update if they aren't already inactive (optional optimization)
        if (existing.data?.status !== 'inactive') {
          batch.update(doc(this.firestore, `employees/${existing.docId}`), {
            status: 'inactive',
            lastSyncedAt: now,
            lastSyncId: syncId,
            updatedAt: now,
          });
        }
      }
    }

    // 4) Commit batch
    await batch.commit();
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

  // async getEmployeesPage(pageSize: number, cursor: EmployeeCursor): Promise<EmployeePage> {
  //   const ref = collection(this.firestore, 'employees');

  //   const q = cursor
  //     ? query(ref, orderBy('employeeId'), startAfter(cursor), limit(pageSize))
  //     : query(ref, orderBy('employeeId'), limit(pageSize));

  //   const snap = await getDocs(q);

  //   const employees: Employee[] = snap.docs.map((d) => {
  //     const data = d.data() as any;
  //     return {
  //       id: d.id,
  //       employeeId: data.employeeId ?? '',
  //       name: data.name ?? '',
  //       department: data.department ?? '',
  //       status: (data.status ?? 'active') as 'active' | 'inactive',
  //       totalTimeSeconds: data.totalTimeSeconds ?? 0,
  //       lastClockIn: data.lastClockIn ?? undefined,
  //     };
  //   });

  //   const nextCursor = snap.docs.length ? snap.docs[snap.docs.length - 1] : null;

  //   return { employees, nextCursor };
  // }

async getEmployeesPageFiltered(
  pageSize: number,
  cursor: EmployeeCursor,
  qState: EmployeeQuery
): Promise<EmployeePage> {

  const ref = collection(this.firestore, 'employees');

  const search = (qState.search ?? '').trim().toLowerCase();
  const hasSearch = search.length > 0;
  const wheres: any[] = [];

  if (qState.status !== 'all') {
    wheres.push(where('status', '==', qState.status));
  }

  // Choose correct indexed field
  const field =
    qState.searchBy === 'name'
      ? 'nameLower'
      : 'employeeIdLower';

  let qFinal;

  if (hasSearch) {
    const end = search + '\uf8ff';

    qFinal = cursor
      ? query(
          ref,
          ...wheres,
          orderBy(field),
          where(field, '>=', search),
          where(field, '<=', end),
          startAfter(cursor),
          limit(pageSize)
        )
      : query(
          ref,
          ...wheres,
          orderBy(field),
          where(field, '>=', search),
          where(field, '<=', end),
          limit(pageSize)
        );
  } else {
    // default sort
    qFinal = cursor
      ? query(ref, ...wheres, orderBy('employeeIdLower'), startAfter(cursor), limit(pageSize))
      : query(ref, ...wheres, orderBy('employeeIdLower'), limit(pageSize));
  }

  const snap = await getDocs(qFinal);

  const employees: Employee[] = snap.docs.map(d => {
    const data = d.data() as any;
    return {
      id: d.id,
      employeeId: data.employeeId ?? '',
      name: data.name ?? '',
      department: data.department ?? '',
      status: (data.status ?? 'active') as any,
      totalTimeSeconds: data.totalTimeSeconds ?? 0,
      lastClockIn: data.lastClockIn ?? null
    };
  });

  const nextCursor = snap.docs.length
    ? snap.docs[snap.docs.length - 1]
    : null;

  return { employees, nextCursor };
}


}
