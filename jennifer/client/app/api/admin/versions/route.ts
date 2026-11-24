import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

// GET: Retrieve version history (optional filter by ?section=hero or ?limit=30)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const section = searchParams.get('section');
    const limit = parseInt(searchParams.get('limit') || '40', 10);

    const client = await clientPromise;
    const db = client.db('stylewithj');

    const filter: any = {};
    if (section && section !== 'all_sections') {
      filter.sectionKey = section;
    }

    const versions = await db
      .collection('content_versions')
      .find(filter)
      .sort({ timestamp: -1 })
      .limit(limit)
      .project({
        versionId: 1,
        sectionKey: 1,
        updatedBy: 1,
        timestamp: 1,
        note: 1,
        restorable: 1,
        // Exclude huge previousData if just listing, or send summarized size
        hasPreviousData: { $ne: ['$previousData', null] }
      })
      .toArray();

    return NextResponse.json({ success: true, versions });
  } catch (error: any) {
    console.error('[API /api/admin/versions GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST: Restore a specific version
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { versionId, adminUser } = body;

    if (!versionId) {
      return NextResponse.json({ success: false, error: 'versionId is required' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('stylewithj');
    const user = adminUser || 'Admin';

    // 1. Locate the version record
    const versionRecord = await db.collection('content_versions').findOne({ versionId });
    if (!versionRecord) {
      return NextResponse.json({ success: false, error: 'Version record not found' }, { status: 404 });
    }

    const { sectionKey, previousData } = versionRecord;
    if (previousData === undefined) {
      return NextResponse.json({ success: false, error: 'Cannot restore: previous data was undefined in this version' }, { status: 400 });
    }

    // 2. Fetch current production document before applying restore
    const currentDoc = await db.collection('content').findOne({ _id: 'global_site_data' as any });

    // 3. Create a safety snapshot of the state RIGHT BEFORE this rollback
    const rollbackSnapshotId = `pre_rollback_${Date.now()}`;
    const now = new Date();

    await db.collection('content_versions').insertOne({
      versionId: rollbackSnapshotId,
      sectionKey,
      previousData: currentDoc ? (sectionKey === 'all' ? currentDoc : currentDoc[sectionKey]) : null,
      newData: previousData,
      updatedBy: `${user} (System Pre-Rollback Guard)`,
      timestamp: now,
      note: `Pre-rollback snapshot before restoring version ${versionId}`,
      restorable: true,
    });

    // 4. Apply the rollback to content
    if (sectionKey === 'all') {
      const { _id, ...cleanRestore } = previousData;
      await db.collection('content').updateOne(
        { _id: 'global_site_data' as any },
        { 
          $set: { 
            ...cleanRestore, 
            updatedAt: now 
          },
          $inc: { _version: 1 }
        },
        { upsert: true }
      );
    } else {
      await db.collection('content').updateOne(
        { _id: 'global_site_data' as any },
        { 
          $set: { 
            [sectionKey]: previousData, 
            updatedAt: now 
          },
          $inc: { _version: 1 }
        },
        { upsert: true }
      );
    }

    // 5. Audit log
    await db.collection('audit_logs').insertOne({
      timestamp: now,
      user,
      action: `ROLLBACK_${sectionKey.toUpperCase()}`,
      target: sectionKey,
      versionId,
      status: 'SUCCESS',
      details: `Restored ${sectionKey} to previous version from ${versionRecord.timestamp}`
    });

    return NextResponse.json({ 
      success: true, 
      message: `Successfully rolled back ${sectionKey} to version snapshot`,
      sectionKey,
      restoredData: previousData 
    });
  } catch (error: any) {
    console.error('[API /api/admin/versions POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
