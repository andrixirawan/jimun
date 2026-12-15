<?php

return [
    'web_url' => env('FRONTEND_URL', 'http://localhost:5174'),
    'mobile_redirect_uri' => 'jimunexpo://auth/callback',
    'mobile_access_minutes' => 15,
    'mobile_session_days' => 30,
];
