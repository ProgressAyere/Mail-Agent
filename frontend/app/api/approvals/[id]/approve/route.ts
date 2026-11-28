import { NextRequest, NextResponse } from 'next/server';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { content } = await request.json();
    const { id: approvalId } = await params;

    // Forward to backend API
    const backendResponse = await fetch(
      `${process.env.BACKEND_API_URL || 'http://localhost:3001'}/api/approvals/${approvalId}/approve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      }
    );

    if (!backendResponse.ok) {
      throw new Error('Backend approval failed');
    }

    const data = await backendResponse.json();
    return NextResponse.json(data);

  } catch (error: any) {
    console.error('Approval error:', error);
    return NextResponse.json(
      { error: error.message || 'Approval failed' },
      { status: 500 }
    );
  }
}
