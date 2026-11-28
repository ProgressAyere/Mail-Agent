import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    // Forward to backend API
    const backendResponse = await fetch(`${process.env.BACKEND_API_URL || 'http://localhost:3001'}/api/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });

    if (!backendResponse.ok) {
      throw new Error('Backend simulation failed');
    }

    const data = await backendResponse.json();
    return NextResponse.json(data);

  } catch (error) {
    console.error('Simulation error:', error);
    const message = error instanceof Error ? error.message : 'Simulation failed';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
