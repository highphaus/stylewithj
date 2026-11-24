import { NextRequest, NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const client = await clientPromise;
    const db = client.db('stylewithj');
    const doc = await db.collection('content').findOne({ _id: 'global_site_data' as any });

    if (!doc) {
      return NextResponse.json({ success: true, data: null, connected: true, version: 1 });
    }

    const { _id, ...cleanData } = doc;
    return NextResponse.json({ 
      success: true, 
      data: cleanData, 
      connected: true, 
      version: doc._version || 1,
      updatedAt: doc.updatedAt 
    });
  } catch (error: any) {
    let errorMsg = error?.message || 'Database unavailable';
    if (errorMsg.includes('SSL alert number 80') || errorMsg.includes('tlsv1 alert internal error')) {
      errorMsg = 'MongoDB Atlas IP Block: Please add 0.0.0.0/0 (Allow Access from Anywhere) in MongoDB Atlas -> Security -> Network Access so Vercel can connect.';
    }
    console.warn('[API /api/site-data GET] Database read error:', errorMsg);
    return NextResponse.json({ success: false, error: errorMsg, connected: false }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { key, data, allData, adminUser, changeNote } = body;

    // Safety check: Do not allow empty or undefined payload writes
    if (!key && !allData) {
      return NextResponse.json({ success: false, error: 'Invalid update payload: missing key or allData' }, { status: 400 });
    }

    const client = await clientPromise;
    const db = client.db('stylewithj');
    const user = adminUser || 'Admin';

    // 1. Fetch current production document before modifying
    const currentDoc = await db.collection('content').findOne({ _id: 'global_site_data' as any });

    // 2. Prepare Version Snapshot before applying changes
    const versionId = `ver_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();

    if (key && data !== undefined) {
      const prevSection = currentDoc ? currentDoc[key] : null;

      // Save version snapshot
      await db.collection('content_versions').insertOne({
        versionId,
        sectionKey: key,
        previousData: prevSection,
        newData: data,
        updatedBy: user,
        timestamp: now,
        note: changeNote || `Updated section: ${key}`,
        restorable: true,
      });

      // Atomic update of production document with optimistic version counter increment
      await db.collection('content').updateOne(
        { _id: 'global_site_data' as any },
        { 
          $set: { 
            [key]: data, 
            updatedAt: now 
          },
          $inc: { _version: 1 }
        },
        { upsert: true }
      );

      // Record in audit log
      await db.collection('audit_logs').insertOne({
        timestamp: now,
        user,
        action: `UPDATE_${key.toUpperCase()}`,
        target: key,
        versionId,
        status: 'SUCCESS',
        details: changeNote || `Updated ${key}`
      });

    } else if (allData && typeof allData === 'object' && Object.keys(allData).length > 0) {
      // Full site data update: capture full previous snapshot
      await db.collection('content_versions').insertOne({
        versionId,
        sectionKey: 'all',
        previousData: currentDoc || {},
        newData: allData,
        updatedBy: user,
        timestamp: now,
        note: changeNote || 'Full site data update',
        restorable: true,
      });

      await db.collection('content').updateOne(
        { _id: 'global_site_data' as any },
        { 
          $set: { 
            ...allData, 
            updatedAt: now 
          },
          $inc: { _version: 1 }
        },
        { upsert: true }
      );

      await db.collection('audit_logs').insertOne({
        timestamp: now,
        user,
        action: 'UPDATE_ALL_DATA',
        target: 'global_site_data',
        versionId,
        status: 'SUCCESS',
        details: changeNote || 'Full site update'
      });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Content synced safely with automatic version snapshot',
      versionId 
    });
  } catch (error: any) {
    let errorMsg = error?.message || 'Failed to save to database';
    if (errorMsg.includes('SSL alert number 80') || errorMsg.includes('tlsv1 alert internal error')) {
      errorMsg = 'MongoDB Atlas IP Block: Please add 0.0.0.0/0 (Allow Access from Anywhere) in MongoDB Atlas -> Security -> Network Access so Vercel can save changes.';
    }
    console.error('[API /api/site-data POST] Database write error:', errorMsg);
    return NextResponse.json({ success: false, error: errorMsg, connected: false }, { status: 200 });
  }
}
