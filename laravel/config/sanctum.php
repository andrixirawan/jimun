<?php

use Laravel\Sanctum\Sanctum;

return [
    'stateful' => array_filter(array_map('trim', explode(',', (string) env(
        'SANCTUM_STATEFUL_DOMAINS',
        'localhost,localhost:5174,127.0.0.1,127.0.0.1:8000'
            .Sanctum::currentApplicationUrlWithPort(),
    )))),
];
