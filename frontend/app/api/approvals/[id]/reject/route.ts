import { NextRequest, NextResponse } from 'next/server';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: approvalId } = await params;

    // Forward to backend API
    const backendResponse = await fetch(
      `${process.env.BACKEND_API_URL || 'http://localhost:3001'}/api/approvals/${approvalId}/reject`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }
    );

    if (!backendResponse.ok) {
      throw new Error('Backend rejection failed');
    }

    const data = await backendResponse.json();
    return NextResponse.json(data);

  } catch (error: any) {
    console.error('Rejection error:', error);
    return NextResponse.json(
      { error: error.message || 'Rejection failed' },
      { status: 500 }
    );
  }
}
