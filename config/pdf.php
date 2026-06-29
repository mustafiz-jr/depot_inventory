<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Default PDF renderer
    |--------------------------------------------------------------------------
    */
    'default' => 'browsershot',

    /*
    |--------------------------------------------------------------------------
    | Browsershot configuration
    |--------------------------------------------------------------------------
    */
    'browsershot' => [
        'node_path' => env('BROWSERSHOT_NODE_PATH', '/home/torvexpo/.nvm/versions/node/v20.20.2/bin/node'),
        'npm_path'  => env('BROWSERSHOT_NPM_PATH', '/home/torvexpo/.nvm/versions/node/v20.20.2/bin/npm'),

        'env' => [
            'PATH' => '/home/torvexpo/.nvm/versions/node/v20.20.2/bin:/usr/local/bin:/bin:/usr/bin',
        ],

        'timeout' => 300,
        'window_size' => [1920, 1080],
    ],
];
