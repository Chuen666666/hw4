# Homework 4 Image Annotation Tool

## Annotation workflow

- Load the next pending image from the database in filename order. Seed rows have `valid = NULL`, and `valid = 1` means complete. Show a completion message once the queue is empty.
- Show the image on the left and a live VOC XML preview on the right. Stack the panels on narrow screens. Show `folder` and `filename` in the initial XML and place the Confirm, Reset, and Download controls below the panels.
- Save each corner immediately and update the preview and markers before prompting for the object name. Save the name separately. Cancel naming by clearing the second corner and retaining the first. Resume an already saved unnamed box on reload.
- Store coordinates in the original image's pixel space. Validate image bounds and require the second point to lie below and to the right of the first. Support one object box per image.
- On Reset, clear the object name and all four coordinates in the database and restore the initial preview. On Confirm, require a complete annotation, set `valid` to `1`, and load the next pending image.
- Download complete annotations as VOC XML using the image's base name, such as `dog1.xml`. Generate the preview and download with the same XML serializer. Keep the latest confirmed image available for download in the same browser tab.

### VOC XML example

```xml
<annotation>
  <folder>pic</folder>
  <filename>dog1.jpg</filename>
  <object>
    <name>dog</name>
    <bndbox>
      <xmin>174</xmin>
      <ymin>101</ymin>
      <xmax>349</xmax>
      <ymax>351</ymax>
    </bndbox>
  </object>
</annotation>
```

### Grading rubric

| Criterion | Weight |
| --- | ---: |
| Automatically load the next image from the database | 10% |
| Display the selected annotation location with JavaScript | 10% |
| Display `folder` and `filename` | 10% |
| Write coordinates on click and clear all four to `NULL` on Reset | 20% |
| Automatically update the VOC XML preview after each click | 20% |
| Update `valid` on Confirm | 10% |
| Download the VOC XML file | 20% |

## Repository and database

- `index.html`, `app.js`, and `styles.css` provide the browser interface. Use `影像標註` in the page heading and browser title. Use relative URLs for the styles, script, and API so the app works at the public root and the school path.
- `api.php` handles `GET` actions `next`, `image`, and `download`. It handles `first`, `second`, `name`, `cancel-second`, `reset`, and `confirm` through JSON `POST` requests. Writes check the annotation version while holding a database row lock. Draft downloads also check the preview version. On a stale request, return the current state so the browser can recover.
- `init.sql` creates the `utf8mb4` table `1151538_hw4` with `filename` as its primary key. It seeds 15 original JPEGs in `image_data`. Preserve the original `folder` and `filename` values in VOC XML. PHP serves the image bytes as `image/jpeg`.
- The seed uses a single source folder and unique filenames. Use `migration-filename-key.sql` for an existing table that needs the same uniqueness guarantee. Keep one box per image for the current rubric. Supporting several boxes or repeated filenames across folders would require changing image identity and annotation storage.
- Website files use `.html`, `.php`, `.sql`, `.js`, and `.css` extensions. Project files such as `AGENTS.md`, `README.md`, and `.gitignore` are also allowed.
- For a private installation with records in the earlier app-owned table, use ``RENAME TABLE `HW4` TO `1151538_hw4`;`` to preserve those records. For an earlier `latin1` schema, use ``ALTER TABLE `1151538_hw4` CONVERT TO CHARACTER SET utf8mb4;`` after the rename.

## Deployment

- Apache on the school host serves the `~/public_html/hw4` checkout at `/~s1151538/hw4/`. Update that checkout with `git pull --ff-only`. [Live site](https://hw4.chuen666666.com/)
- Import `init.sql` into the assigned MariaDB database during initial setup. Use the existing seeded table for routine deployments. Keep the SQL import copy outside the public directory.
- PHP requires PDO MySQL, DOM, and mbstring. On the school server, configure the `HW4_DB_*` variables through Apache `SetEnv` in server-local `.htaccess`. Keep the database password and Tunnel token in server-local settings.
- Cloudflare DNS uses a proxied CNAME from `hw4.chuen666666.com` to the `hw4` Tunnel. Keep the user-level `cloudflared` process running on the school server while the site needs to be reachable. The published application forwards to `http://127.0.0.1:80` with the path pattern below.

```text
^/~s1151538/hw4/(index\.html|app\.js|styles\.css|api\.php)?$
```

The Cloudflare URL Rewrite Rule matches the homepage and its required resources.

```text
http.host eq "hw4.chuen666666.com" and
http.request.uri.path in {"/" "/index.html" "/app.js" "/styles.css" "/api.php"}
```

Set the path rewrite expression to `concat("/~s1151538/hw4", http.request.uri.path)` and preserve the query string so API actions reach PHP. The browser displays the clean public URL.

### Database settings

| Environment variable | Local development default |
| --- | --- |
| `HW4_DB_HOST` | `127.0.0.1` |
| `HW4_DB_PORT` | `3306` |
| `HW4_DB_NAME` | `hw4` |
| `HW4_DB_USER` | `root` |
| `HW4_DB_PASSWORD` | Empty |

### Deployment checks

- Check `GET /~s1151538/hw4/api.php?action=next` against Apache on the school host and `GET /api.php?action=next` on the public hostname. Both return an HTTP 200 response with an `annotation` field when PHP can read the database.
- Open the public root from an external network and check the page layout, image, and initial XML. Use a separate test database when verifying actions that write annotations.
- Check Apache's PHP error log when the API returns HTTP 500. The browser receives a generic error response.

## Formatting and lint

- Use LF line endings and one final newline. Follow the user's global VS Code formatting settings for each language.
- Run the configured formatters and lint checks before handing off changes. The current settings use Prettier for HTML and JavaScript, the built-in VS Code formatter for CSS, PHP CS Fixer for PHP, and markdownlint for Markdown.
- Verify runtime changes with a seeded test database. Test the initial view, both clicks on a scaled image, persistence, reset, confirmation and queue exhaustion, and matching XML preview and download. Include Unicode object names and characters that require XML escaping.
