import { NextRequest, NextResponse } from 'next/server'
import { cloudinary } from '@/lib/cloudinary/config'
import { requireAdmin } from '@/lib/auth/require-admin'

function getCloudinaryCredentials() {
  const cfg = cloudinary.config()
  const cloudName = cfg.cloud_name || process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  const apiKey = cfg.api_key || process.env.CLOUDINARY_API_KEY
  const apiSecret = cfg.api_secret || process.env.CLOUDINARY_API_SECRET

  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    })
  }

  return { cloudName, apiKey, apiSecret }
}

export async function POST(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin()
    if (!adminCheck.authorized) {
      return NextResponse.json({ error: adminCheck.error }, { status: adminCheck.status })
    }

    const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials()
    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: 'Cloudinary is not configured on the server' },
        { status: 500 }
      )
    }

    let folder = 'products'
    try {
      const body = await request.json()
      if (typeof body?.folder === 'string' && body.folder.trim()) {
        folder = body.folder.trim().replace(/[^a-zA-Z0-9/_-]/g, '')
      }
    } catch {
      // Empty or non-JSON body defaults to 'products'
    }

    const timestamp = Math.round(Date.now() / 1000)
    const paramsToSign = {
      folder,
      timestamp,
    }

    const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret)

    return NextResponse.json({
      signature,
      timestamp,
      cloudName,
      apiKey,
      folder,
    })
  } catch (error: any) {
    console.error('Cloudinary signature API error:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to generate upload signature' },
      { status: 500 }
    )
  }
}
