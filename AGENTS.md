# Homework 4: Image Annotation Tool

## Assignment requirements

- Automatically load the next pending image from the database. A `valid` value of `1` represents the assignment's `T` state. Starter rows have `valid = NULL`.
- Show the image on the left and a live VOC XML preview on the right. The initial preview contains `folder` and `filename` from the database. Place the Confirm, Reset, and Download controls below the two panels.
- On the first click, capture the upper-left corner as `xmin` and `ymin`. Write both values to the database, display the selected location with JavaScript, and immediately update the XML preview.
- On the second click, capture the lower-right corner as `xmax` and `ymax` and prompt for the object name. Write the coordinates and name to the database and update the XML preview as the annotation changes.
- On Reset, set all four coordinate fields to `NULL` and return the current image and XML preview to their initial annotation state.
- On Confirm, set `valid` to `1`. Load the next pending image after the update succeeds.
- On Download, export the current image's annotation as a VOC XML file.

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

## Implementation plan

1. Use `index.html` as the entry point and keep the image and preview side by side. Put styles and interactions in `.css` and `.js` files. Use PHP to connect to MySQL and use `init.sql` to create and seed the table.
2. Use the `HW4` table and its `filename` primary key. Support one object box per image under the current schema. Query pending images in filename order and show a completion message when the queue is empty. Use `utf8mb4` when storing object names.
3. Convert click positions to original-image pixel coordinates, including when the displayed image is scaled. Mark the upper-left point after the first click and draw the completed box after the second. Check that both points fall inside the image and that the lower-right point is below and to the right of the upper-left point. Reset also clears the object name.
4. Serve the JPEG stored in `HW4.image_data` by filename from PHP with `Content-Type: image/jpeg`. Use PHP for annotation reads, coordinate writes, Reset, and Confirm. Confirm only after the name and all four coordinates are present. If an update fails, keep the current image available for retry.
5. Use the same XML generation logic for the preview and download. Escape XML text values and use the image's base name for the download, such as `dog1.xml`.
6. Verify the initial view, database writes and preview after each click, Reset, Confirm and advance, the empty queue, and XML download. Also verify coordinates on scaled images and XML escaping for object names containing special characters.

## Repository and deployment

- Website files use `.html`, `.php`, `.sql`, `.js`, and `.css` extensions. Project files such as `AGENTS.md`, `README.md`, and `.gitignore` are also allowed.
- `init.sql` imports the 15 original JPEGs into `HW4.image_data`. Preserve the original `folder` and `filename` values for VOC metadata. The `pic` folder value in the XML is metadata for the source dataset. PHP retrieves the image bytes from the database.
- The planned public hostname is `hw4.chuen666666.com` via Cloudflare. Use relative URLs for same-origin browser requests so the same page can run locally and on the public host.
- `index.html` currently contains the starter layout. Annotation interactions and the PHP endpoints are planned work.
