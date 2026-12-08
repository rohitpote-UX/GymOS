<?php

return [
    /*
    | Proxies allowed to set X-Forwarded-* headers (client IP, https).
    | Comma-separated IPs/CIDRs, e.g. "172.16.0.0/12" for the Docker network,
    | or "*" to trust whoever connects (only when nothing else can reach the app).
    | Unset = trust no proxy, so a client cannot fake its IP to dodge rate limits.
    */
    'proxies' => env('TRUSTED_PROXIES'),
];
