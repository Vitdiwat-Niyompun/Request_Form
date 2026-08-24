process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import { NextResponse } from "next/server";
import sql from "mssql";

const sqlConfig = {
  user: "", 
  password: "", 
  database: "", 
  server: "", 
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
  options: {
    encrypt: false, 
    trustServerCertificate: true, 
  },
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { formData, folio } = body;

    const fullReqName =
      `${formData.nameTitle || ""}${formData.fullName || ""}`.trim();

    console.log("Connecting to SQL Server");
    let pool = await sql.connect(sqlConfig);

    console.log("Executing SQL");

    const sqlResult =
      await 
      pool
        .request()
        .input("NameReq", sql.NVarChar, fullReqName)
        .input("Org", sql.NVarChar, formData.departmentName || formData.company)
        .input("Position", sql.NVarChar, null)
        .input("empno", sql.NVarChar, formData.employeeId)
        .input("Location", sql.NVarChar, formData.location)
        .input("Subject", sql.NVarChar, formData.purpose)
        .input("Date", sql.Date, formData.startDate || new Date())
        .input("DateReq", sql.DateTime, new Date())
        .input(
          "Type_car",
          sql.NVarChar,
          formData.carType || formData.mainTravelMode,
        )
        .input("NumberCar", sql.NVarChar, formData.carPlate || "")
        .input("Attached", sql.NVarChar, null) 
        .query(`
        INSERT INTO [ReqAdmin].[dbo].[ReqAdmin] 
        (NameReq, Org, Position, empno, Location, Subject, Date, DateReq, Type_car, NumberCar, Attached)
        VALUES 
        (@NameReq, @Org, @Position, @empno, @Location, @Subject, @Date, @DateReq, @Type_car, @NumberCar, @Attached);
      `);

    console.log("✅ Successfully saved to SQL Server Table [dbo].[ReqAdmin]");

    const k2ApiUrl =
      "";
    const username = "";
    const password = "";

    const basicAuth = Buffer.from(`${username}:${password}`).toString("base64");

    console.log("Starting K2 Workflow");
    const k2Response = await fetch(k2ApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        folio: folio,
        priority: 1,
        expectedDuration: 86400,
        dataFields: {},
      }),
    });

    if (!k2Response.ok) {
      const errorText = await k2Response.text();
      console.log("\nK2 REJECTED THE REQUEST");
      console.log("Status:", k2Response.status, k2Response.statusText);
      console.log("K2 Error Details:", errorText);
      console.log("--------------------------------------\n");

      return NextResponse.json(
        { message: `K2 Error: ${k2Response.status} - Check terminal.` },
        { status: k2Response.status },
      );
    }

    const k2Result = await k2Response.json();
    console.log("✅ Successfully submitted to K2 workflow ID 92:", folio);

    return NextResponse.json(
      { success: true, k2Data: k2Result },
      { status: 200 },
    );
  } catch (error: any) {
    console.error("\nINTERNAL SERVER ERROR");
    console.error(error);
    console.error("--------------------------------\n");

    return NextResponse.json(
      { message: "Internal Server Error", error: error.message },
      { status: 500 },
    );
  }
}
