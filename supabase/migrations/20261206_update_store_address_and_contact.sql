-- Update Cedar Elevators Industries address and contact details in store_settings
UPDATE store_settings
SET
  address_line1 = '20, Ground Floor, Vinayagar Koil Street',
  address_line2 = 'Kalaivanar Nagar, Padi',
  city = 'Chennai',
  state = 'Tamil Nadu',
  postal_code = '600050',
  country = 'India',
  gst_number = '33TZCPS1782R1Z6',
  support_phone = '+91 7871731844',
  secondary_phone = '+04431622669',
  whatsapp_number = '+917871731844',
  updated_at = NOW();
