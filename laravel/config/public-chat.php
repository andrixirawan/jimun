<?php

return [
    'model' => env('PUBLIC_CHAT_MODEL', 'gpt-6-luna'),
    'daily_limit' => (int) env('PUBLIC_CHAT_DAILY_LIMIT', 150),
];
