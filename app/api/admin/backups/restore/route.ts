import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

// POST: Restore production database from a verified backup
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { backupId, adminUser, confirmation } = body;

    if (!backupId) {
      return NextResponse.json({ success: false, error: 'backupId is required' }, { status: 400 });
    }

    if (confirmation !== 'CONFIRM_RESTORE') {
      return NextResponse.json({ 
        success: false, 
        error: 'Explicit confirmation required. Please confirm restoration.' 
      }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('stylewithj');
    const user = adminUser || 'Admin';

    // 1. Locate the backup record
    const backupRecord = await db.collection('backups').findOne({ backupId });
    if (!backupRecord || !backupRecord.snapshot) {
      return NextResponse.json({ success: false, error: 'Backup snapshot not found or corrupted' }, { status: 404 });
    }

    // 2. Fetch CURRENT active production document
    const currentDoc = await db.collection('content').findOne({ _id: 'global_site_data' as any });

    // 3. CRITICAL DATA PROTECTION: Take an automatic pre-restore safety snapshot of the CURRENT database
    const preRestoreBackupId = `pre_restore_${Date.now()}`;
    const now = new Date();

    if (currentDoc) {
      await db.collection('backups').insertOne({
        backupId: preRestoreBackupId,
        createdAt: now,
        type: 'pre-restore',
        note: `Automatic safety snapshot created immediately before restoring backup: ${backupId}`,
        createdBy: `${user} (Pre-Restore Protection)`,
        snapshot: currentDoc,
        documentCount: 1,
        sizeBytes: Buffer.byteLength(JSON.stringify(currentDoc), 'utf8'),
        verified: true,
      });
    }

    // 4. Restore the snapshot into the production content collection
    const snapshotData = backupRecord.snapshot;
    const { _id, ...cleanData } = snapshotData;

    await db.collection('content').updateOne(
      { _id: 'global_site_data' as any },
      { 
        $set: { 
          ...cleanData, 
          updatedAt: now 
        },
        $inc: { _version: 1 }
      },
      { upsert: true }
    );

    // 5. Audit log the restore event
    await db.collection('audit_logs').insertOne({
      timestamp: now,
      user,
      action: 'DATABASE_RESTORE_EXECUTED',
      target: backupId,
      status: 'SUCCESS',
      details: `Restored database to backup point ${backupId} (${backupRecord.createdAt}). Safety snapshot saved as ${preRestoreBackupId}.`
    });

    return NextResponse.json({ 
      success: true, 
      message: `Database successfully restored to snapshot ${backupId}. Safety snapshot ${preRestoreBackupId} preserved.`,
      restoredAt: now,
      safetySnapshotId: preRestoreBackupId,
      restoredData: cleanData
    });
  } catch (error: any) {
    console.error('[API /api/admin/backups/restore POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
