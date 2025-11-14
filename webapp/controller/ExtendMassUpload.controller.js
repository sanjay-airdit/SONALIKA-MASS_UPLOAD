sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/comp/valuehelpdialog/ValueHelpDialog"
  ],
  function (Controller, JSONModel, MessageToast, MessageBox, Fragment, Filter, FilterOperator, ValueHelpDialog) {
    "use strict";

    return Controller.extend("qudgmaterialmassupload.controller.ExtendMassUpload", {
      onInit: function () {
        this.getOwnerComponent().getRouter().getRoute("ExtendMassUpload").attachPatternMatched(function (oEvent) {
          const oWizard = this.oWizard;
          oWizard.discardProgress(oWizard.getSteps()[0]); // Reset to the first step
          oWizard.setCurrentStep(oWizard.getSteps()[0]); // Ensure the wizard starts from the first step

          // Clear MultiComboBox selections
          this.oMultiComboBox = this.getView().byId("idMultiCombo");
          this.oMultiComboBox.setSelectedKeys([]);
          this.oMultiComboBox.setEditable(true);
          this.getView().byId("idRequest")?.setText("");

          this.getOwnerComponent().getModel("MaterialType")?.setData([]);

          this.reqid = '';

          // Clear SmartTable and SmartChart bindings
          if (this.SmartErrorTable) {
            this.SmartErrorTable.rebindTable();
          }
          if (this.SmartErrorChart) {
            this.SmartErrorChart.rebindChart();
          }

          // Reset any other UI elements (e.g., FileUploader, ProgressIndicator, etc.)
          const oTable = this.getView().byId("idMtype_table");
          if (oTable) {
            oTable.getItems().forEach(function (oItem) {
              const oFileUploader = oItem.getCells().find(cell => cell instanceof sap.ui.unified.FileUploader);
              if (oFileUploader) {
                oFileUploader.setValue("");
                oFileUploader.setValueState("None");
              }
            });
          }

          this.SmartErrorChart = this.getView().byId("smartErrorChart")
          this.SmartErrorTable = this.getView().byId("smartErrorTable")
          this._ReadErrorData()
          if (this.reqid) {
            setTimeout(() => {
              this.SmartErrorChart.rebindChart()
              this.SmartErrorTable.rebindTable()
            }, 1000)
          }

          const buttonSettings = {
            editButton: false,
            clearButton: false,
            submitButton: true,
            docSubmitButton: true,
          };

          const buttonModel = new JSONModel(buttonSettings);
          this.getView().setModel(buttonModel, "buttonModel");

        }, this);

        //this.oProgressIndicator = this.getView().byId("idProgressIndicator");
        this.oWizard = this.getView().byId("idCreateMaterialWizard");

      },
      _ReadErrorData: function () {

        //SET HEADER DATA
        const graphStats = {
          visible: false,
          totalCount: 0,
          errorCount: 0,
          noErrorCount: 0,
          overFlowBar: false,
          proceed: false,
          proceedWithoutError: false,
          cancel: false,
        };

        const graphStatsModel = new JSONModel(graphStats);
        this.getView().setModel(graphStatsModel, "graphStatsModel");

        if (this.reqid) {
          let oModel = this.getOwnerComponent().getModel();
          oModel.read("/ZI_QU_DG_Mara_Errorcount", {
            filters: [new sap.ui.model.Filter("Reqid", "EQ", this.reqid)],
            success: function (res) {
              const error = res?.results[0]?.Errors > 0;
              this.getView().getModel("graphStatsModel").setData({
                visible: true,
                totalCount: +res?.results[0]?.Errors + +res?.results[0]?.Without_Errors,
                errorCount: res?.results[0]?.Errors,
                noErrorCount: res?.results[0]?.Without_Errors,
                overFlowBar: true,
                proceed: !error,
                proceedWithoutError: error,
                cancel: true,
              });
            }.bind(this),
            error: function (err) {
              console.error(err)
            },
          });

          //SET VIZ PROPERTIES
          this.SmartErrorChart.getChartAsync().then((chart) => {
            const oVizProperties = {
              plotArea: {
                dataLabel: {
                  visible: true,
                },
                colorPalette: ["#f53131", "#30914c"],
              },
            };
            chart.setVizProperties(oVizProperties);
            chart.attachSelectData(this.onSelectChart, this);
          });

          //REBIND TABLE AND CHART
          this.SmartErrorTable.rebindTable();
          this.SmartErrorChart.rebindChart();
        }
      },

      onChangeMaterialType: function () {
        this.getView().getModel("buttonModel").setData({
          editButton: false,
          clearButton: true,
          submitButton: true,
          docSubmitButton: true,
        });
      },

      formatMaterialType: function (materialType) {
        var materialTypeText = this.getView().getModel().getProperty("/I_MaterialType('" + materialType + "')/MaterialType_Text");
        return materialType + " (" + materialTypeText + ")";
      },

      onPressSubmit: function (oEvent) {
        const oWizard = this.oWizard;
        const oCurrentStep = this.getView().byId("idMaterialType");
        this.oMultiComboBox = this.getView().byId("idMultiCombo");
        const materialTypes = this.oMultiComboBox.getSelectedKeys();

        if (materialTypes.length === 0) {
          oCurrentStep.setValidated(false);
          oWizard.previousStep();
          MessageToast.show("Please select a Material Type to proceed.");
          return;
        }

        oCurrentStep.setValidated(true);



        //GET TEMPLATE FOR DOWNLOAD
        oWizard.setBusy(true)
        let oModel = this.getOwnerComponent().getModel("ZQU_DG_MAT_MASS_UPLOAD_SRV");
        let aPromises = [];
        let aMaterialTypes = [];
        materialTypes.forEach((sMaterial) => {
          let oPromise = new Promise((resolve, reject) => {
            oModel.callFunction("/Get_related_tables", {
              method: "POST",
              urlParameters: {
                MTART: sMaterial
              },
              success: function (oData) {
                aMaterialTypes.push({ mType: sMaterial, template: JSON.parse(oData.final_data) })
                resolve();
              },
              error: function (oErr) {
                console.error(oErr);
                reject(oErr);
              }
            });
          });

          aPromises.push(oPromise);
        });

        // Wait for all attachment fetches to complete
        let that = this
        Promise.all(aPromises)
          .then(() => {
            debugger;
            oWizard.setBusy(false)
            that.getOwnerComponent().getModel("MaterialType").setData(aMaterialTypes);
            that.oMultiComboBox.setEditable(false);

            that.getView().getModel("buttonModel").setData({
              editButton: true,
              clearButton: true,
              submitButton: false,
              docSubmitButton: true,
            });

            // that.oProgressIndicator.setPercentValue(33);
            // that.oProgressIndicator.setDisplayValue(`${33}%`);

            oWizard.nextStep();
          })
          .catch((oErr) => {
            oWizard.setBusy(false)
            console.error("Error fetching attachments:", oErr);
          })
          .finally(() => {

          });
      },

      onPressClear: function (oEvent) {
        const oWizard = this.oWizard;
        const oCurrentStep = this.getView().byId("idMaterialType");
        oCurrentStep.setValidated(false);
        oWizard.previousStep();
        oWizard.previousStep();
        oWizard.previousStep();
        oWizard.previousStep();

        this.oMultiComboBox = this.getView().byId("idMultiCombo");
        this.oMultiComboBox.setSelectedKeys([]);
        this.oMultiComboBox.setEditable(true);

        this.getView().getModel("buttonModel").setData({
          editButton: false,
          clearButton: false,
          submitButton: true,
          docSubmitButton: true,
        });
        this.getView().getModel("graphStatsModel").setData({
          visible: false,
          totalCount: 0,
          errorCount: 0,
          noErrorCount: 0,
          overFlowBar: false,
          proceed: false,
          proceedWithoutError: false,
          cancel: false,
        });
      },
      onPressEdit: function () {
        this.oMultiComboBox = this.getView().byId("idMultiCombo");
        this.oMultiComboBox.setEditable(true);

        const currentKeys = this.oMultiComboBox.getSelectedKeys();
        this.oMultiComboBox.setSelectedKeys(currentKeys);

        const oCurrentStep = this.getView().byId("idMaterialType");
        oCurrentStep.setValidated(false);

        this.getView().getModel("buttonModel").setData({
          editButton: false,
          clearButton: true,
          submitButton: true,
          docSubmitButton: true,
        });

        MessageToast.show("You can now modify your Material Type selection");
      },

      onClickDownloadTemplate: function (oEvent) {
        debugger;
        let sMaterialType = oEvent.getSource().getParent().getBindingContext("MaterialType").getObject().mType
        let oTemplateData = oEvent.getSource().getParent().getBindingContext("MaterialType").getObject().template
        this._GenerateExcelTemplate(oTemplateData, sMaterialType)
      },

      onSubmitExcel: async function (oEvent) {
        var oDescriptionInput = this.byId("requestDescriptionInput");
        var oPriorityInput = this.byId("requestPriorityInput");
        var sDescription = oDescriptionInput.getValue();
        var sPriority = oPriorityInput.getValue();

        // setting into global values 
        this.reqprio = sPriority;
        this.req_desc = sDescription;

        // Reset value states to clear previous errors
        oDescriptionInput.setValueState(sap.ui.core.ValueState.None);
        oPriorityInput.setValueState(sap.ui.core.ValueState.None);

        // Validate if description and priority are not empty
        let bValid = true;
        if (!sDescription) {
          oDescriptionInput.setValueState(sap.ui.core.ValueState.Error);
          oDescriptionInput.setValueStateText("Description is required");
          bValid = false;
        }
        if (!sPriority) {
          oPriorityInput.setValueState(sap.ui.core.ValueState.Error);
          oPriorityInput.setValueStateText("Priority is required");
          bValid = false;
        }

        if (!bValid) {
          //sap.m.MessageToast.show("Description and Priority are required fields!");
          return; // Stop execution if validation fails
        }

        let bValidate = await this._ValidateExcelFiles();

        if (bValidate) {
          // Show confirmation dialog
          sap.m.MessageBox.confirm(
            "Are you sure want to submit?",
            {
              title: "Confirm Submission",
              onClose: function (oAction) {
                if (oAction === sap.m.MessageBox.Action.OK) {
                  this.oWizard.setBusy(true);
                  var oModel = this.getOwnerComponent().getModel("ZQU_DG_MAT_MASS_UPLOAD_SRV");
                  oModel.read("/MassUploadSet", {
                    success: function (res) {
                      this.reqid = res.results[0].reqid;
                      this.processMassUpload(this.reqid);
                      this.getView().byId("idRequest").setText(`Request Id : ${this.reqid}`);
                      this.getView().getModel("buttonModel").setData({
                        editButton: true,
                        clearButton: true,
                        submitButton: false,
                        docSubmitButton: false,
                      });
                    }.bind(this),
                    error: function (err) {
                      sap.m.MessageBox.error(
                        "Cannot Fetch Data: " + JSON.stringify(err)
                      );
                      this.oWizard.setBusy(false);
                    }.bind(this),
                  });
                } else {
                  // User clicked No or Cancel - do nothing
                  sap.m.MessageToast.show("Submission cancelled");
                }
              }.bind(this)
            }
          );
        } else {
          sap.m.MessageToast.show("Invalid File Format...!!");
        }
      },
      _ValidateExcelFiles: async function () {
        let that = this;
        let oTable = this.getView().byId('idMtype_table');
        let aItems = oTable.getItems();

        let validationPromises = [];

        aItems.forEach(function (oItem) {
          let aCells = oItem.getCells();
          aCells.forEach(function (oCell) {
            if (oCell instanceof sap.ui.unified.FileUploader) {
              let sValue = oCell.getValue();
              if (sValue) {
                let sFileType = sValue.split('.').pop().toLowerCase();
                if (sFileType === 'xlsx') {
                  let oFile = oCell.oFileUpload.files[0];
                  if (oFile) {
                    validationPromises.push(that._readAndValidateExcel(oFile, oCell, that));
                  } else {
                    oCell.setValueState('Error');
                    oCell.setValueStateText('File upload failed');
                    validationPromises.push(Promise.resolve(false));
                  }
                } else {
                  oCell.setValueState('Error');
                  oCell.setValueStateText('Invalid File Type');
                  validationPromises.push(Promise.resolve(false));
                }
              } else {
                oCell.setValueState('Error');
                oCell.setValueStateText("No file uploaded");
                validationPromises.push(Promise.resolve(false));
              }
            }
          });
        });

        let results = await Promise.all(validationPromises);

        return results.every(isValid => isValid);
      },
      _readAndValidateExcel: function (oFile, oCell, that) {
        return new Promise((resolve, reject) => {
          var reader = new FileReader();
          reader.onload = function (e) {
            var data = new Uint8Array(e.target.result);
            var workbook = XLSX.read(data, { type: "array" });

            let isBlankSheet = true;
            var uploadedData = [];

            workbook.SheetNames.forEach(sheetName => {
              var sheet = workbook.Sheets[sheetName];
              var sheetJson = XLSX.utils.sheet_to_json(sheet, { header: 1 });

              // Blank content check: at least one non-empty cell from row index 2 (row 3 in Excel)
              if (sheetJson.length > 2) {
                for (let i = 2; i < sheetJson.length; i++) {
                  let row = sheetJson[i];
                  if (row && row.some(cell => cell !== null && cell !== undefined && cell !== "")) {
                    isBlankSheet = false;
                    break;
                  }
                }
              }

              uploadedData.push({
                TABNAME: sheetName,
                TAB_VALUE: sheetJson[0] // Store the first row for structure validation
              });
            });

            if (isBlankSheet) {
              oCell.setValueState('Error');
              oCell.setValueStateText("Excel sheet is blank. Please enter at least one value.");
              return resolve(false);
            }

            // Validate structure against expected template
            let expectedData = oCell.getParent().getBindingContext("MaterialType").getObject().template;
            let isValidExcel = that._validateUploadedExcel(uploadedData, expectedData);

            if (!isValidExcel) {
              oCell.setValueState('Error');
              oCell.setValueStateText("File Mismatch...!!");
              return resolve(false);
            }

            oCell.setValueState('None');
            resolve(true);
          };

          reader.onerror = function (error) {
            oCell.setValueState('Error');
            oCell.setValueStateText("File Read Error");
            resolve(false);
          };

          reader.readAsArrayBuffer(oFile);
        });
      },

      _GenerateExcelTemplate: async function (oData, sMaterialType) {
        const workbook = new ExcelJS.Workbook();

        for (const table of oData) {
          const worksheet = workbook.addWorksheet(table.TABNAME);

          // First row for FIELDNAME
          const fieldNameRow = table.TAB_VALUE.map(field => field.FIELDNAME);
          worksheet.addRow(fieldNameRow);

          // Second row for SCRTEXT_L
          const labelRow = table.TAB_VALUE.map(field => field.SCRTEXT_L || '');
          worksheet.addRow(labelRow);

          for (let i = 0; i < 18; i++) {
            worksheet.addRow([]);
          }

          // Style the first row (FIELDNAME)
          const header1 = worksheet.getRow(1);
          header1.height = 20;
          header1.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const field = table.TAB_VALUE[colNumber - 1];
            const isRed = field.KEYFLAG === 'X' || field.MANDATORY === 'X';
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: isRed ? 'FFFF0000' : 'FFFFFF00' }
            };
            cell.font = {
              color: { argb: 'FF000000' },
              bold: true
            };
            cell.alignment = {
              vertical: 'middle',
              horizontal: 'center'
            };
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
          });

          // Style the second row (SCRTEXT_L)
          const header2 = worksheet.getRow(2);
          header2.height = 20;
          header2.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const field = table.TAB_VALUE[colNumber - 1];
            const isRed = field.KEYFLAG === 'X' || field.MANDATORY === 'X';
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: isRed ? 'FFFF0000' : 'FFFFFF00' }
            };
            cell.font = {
              color: { argb: 'FF000000' },
              bold: true
            };
            cell.alignment = {
              vertical: 'middle',
              horizontal: 'center'
            };
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
          });

          for (let i = 3; i <= 21; i++) {
            const row = worksheet.getRow(i);
            table.TAB_VALUE.forEach((field, colIndex) => {
              const cell = row.getCell(colIndex + 1);
              cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
              };
            });
          }

          worksheet.columns.forEach(column => {
            column.width = 25;
          });

          worksheet.views = [
            {
              state: 'frozen',
              ySplit: 2
            }
          ];

          worksheet.autoFilter = {
            from: {
              row: 1,
              column: 1
            },
            to: {
              row: 2,
              column: table.TAB_VALUE.length
            }
          };
        }

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${sMaterialType}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        MessageToast.show("Excel Template Downloaded Successfully!");
      },

      _validateUploadedExcel: function (uploadedData, expectedData) {
        // Extract sheet names from both uploaded and expected data
        let uploadedSheetNames = uploadedData.map(sheet => sheet.TABNAME);
        let expectedSheetNames = expectedData.map(sheet => sheet.TABNAME);

        // ✅ Ensure the number of sheets match
        if (uploadedSheetNames.length !== expectedSheetNames.length) {
          return false;
        }

        // ✅ Ensure all expected sheets exist and no extra sheets are present
        let hasSameSheets = uploadedSheetNames.every(sheet => expectedSheetNames.includes(sheet)) &&
          expectedSheetNames.every(sheet => uploadedSheetNames.includes(sheet));
        if (!hasSameSheets) {
          return false;
        }

        // ✅ Validate field names for each matching sheet
        let isValidFields = expectedData.every(expectedSheet => {
          let uploadedSheet = uploadedData.find(sheet => sheet.TABNAME === expectedSheet.TABNAME);
          if (!uploadedSheet) return false; // Sheet not found (extra safety check)

          return JSON.stringify(uploadedSheet.FIELDNAMES) === JSON.stringify(expectedSheet.FIELDNAMES);
        });

        return isValidFields;
      },

      processMassUpload: function (reqid) {
        debugger;
        let oTable = this.getView().byId("idMtype_table").getItems();
        let aFileUploader = [];
        let that = this;

        oTable.forEach((item) => {
          aFileUploader.push({
            fileUploader: item.getAggregation("cells")[2],
            materialType: item.getBindingContext("MaterialType").getObject().mType
          });
        });

        this.count = 0;
        aFileUploader.forEach((data) => {
          var oDataModel = that.getView().getModel("ZQU_DG_MAT_MASS_UPLOAD_SRV");
          var sTokenForUpload = oDataModel.getSecurityToken();
          var oHeaderParameter = new sap.ui.unified.FileUploaderParameter({
            name: "X-CSRF-Token",
            value: sTokenForUpload,
          });

          // Use material type instead of file name
          var sMaterialType = data.materialType;
          var oHeaderSlug = new sap.ui.unified.FileUploaderParameter({
            name: "SLUG",
            value: `${sMaterialType}|${reqid}|${that.reqprio}|${that.req_desc}|MassExtend`,
          });

          // Header parameters need to be removed then added
          data.fileUploader.removeAllHeaderParameters();
          data.fileUploader.addHeaderParameter(oHeaderParameter);
          data.fileUploader.addHeaderParameter(oHeaderSlug);
          var sUrl = oDataModel.sServiceUrl + "/MassUploadSet";
          data.fileUploader.setUploadUrl(sUrl);
          data.fileUploader.upload();
          this.count++;
        });
      },
      handleUploadComplete: function (oEvent) {
        var oDescriptionInput = this.byId("requestDescriptionInput");
        var oPriorityInput = this.byId("requestPriorityInput");
        var sResponse = oEvent.getParameter("status");
        let error = oEvent.getParameters("response").response;
        if (sResponse === 201 || sResponse === 202 || sResponse === 204) {
          MessageToast.show(`Files (${this.count}) uploaded Successfully`);

          this.oWizard.setBusy(false);
          //oCurrentStep.setValidated(true);
          if (this._oFragment && this._oFragment.isOpen()) {
            this._oFragment.close();
          }
          const oRouter = this.getOwnerComponent().getRouter();
          oRouter.navTo("OverViewPage", {
            Reqid: this.reqid,
            req_status: "Process not Started"
          });
          // Clear inputs
          oDescriptionInput.setValue("");
          oPriorityInput.setValue("");

        } else {
          const fullError = error.split('/SAP/')[0];
          const errorMessage = fullError.replace('SY/530', '');

          sap.m.MessageBox.error("Upload Failed: " + errorMessage, {
            title: "Error"
          });
          this.getView().getModel("buttonModel").setData({
            editButton: true,
            clearButton: true,
            submitButton: true,
            docSubmitButton: true,
          });

          this.oWizard.setBusy(false);
        }
      },

      onBeforeRebindChart: function (oEvent) {
        oEvent.getParameter("bindingParams").filters.push(new sap.ui.model.Filter("Reqid", "EQ", this.reqid));
      },

      onBeforeRebindTable: function (oEvent) {
        let that = this;
        let oBindingParams = oEvent.getParameter("bindingParams")
        oBindingParams.filters.push(new sap.ui.model.Filter("Reqid", "EQ", this.reqid));

        if (this.oErrorFilter) {
          oBindingParams.filters.push(this.oErrorFilter);
        }
        oBindingParams.events = {
          dataReceived: function (oDataReceivedEvent) {
            that._UploadedData = oDataReceivedEvent.getParameter("data").results;
          }
        };
      },



      formatRowHighlight: function (oValue) {
        if (oValue) {
          return "Error";
        } else {
          return "Success";
        }
      },

      onActionButtonPress: function (oEvent) {
        // debugger
        var oButton = oEvent.getSource();
        let selectedTableData = oEvent
          .getSource()
          .getBindingContext()
          .getObject();
        const selData = new JSONModel(selectedTableData);
        this.byId("actionSheet").openBy(oButton);
        this.byId("actionSheet").setModel(selData, "selData");
      },

      onSelectChart: function (oEvent) {
        const type = oEvent.getParameters().data[0].data.measureNames;
        const oTable = this.getView().byId("smartErrorTable");

        if (type === "Errors") {
          this.oErrorFilter = new sap.ui.model.Filter({
            path: "IsError",
            operator: sap.ui.model.FilterOperator.EQ,
            value1: true,
          });
        } else {
          this.oErrorFilter = new sap.ui.model.Filter({
            path: "IsError",
            operator: sap.ui.model.FilterOperator.EQ,
            value1: false,
          });
        }
        oTable.rebindTable();
      },

      wizardCompletedHandler: function () {
        var oWizard = this.oWizard;
        var oLastStep = this.getView().byId("idOverview");

        // Optionally hide or reset steps as necessary
        oLastStep.setValidated(false); // Ensure it's validated
        oWizard.goToStep(oLastStep);
      },

      onCheckDuplicate: function (oEvent) {
        this.oTable = this.getView().byId("smartErrorTable");

        this.oTable.setBusy(true);
        var rowData = oEvent.getSource().getModel("selData").getData();
        const currentRecord = new JSONModel([rowData]);
        this.getView().setModel(currentRecord, "currentRecord");

        const oModel = this.getOwnerComponent().getModel(

        );

        var mParameters = {
          SNo: rowData.SNo,
          Reqid: this.reqid,
          Matnr: rowData.Matnr,
          IsActiveEntity: true,
        };

        oModel.callFunction("/CheckDuplicate", {
          method: "POST",
          urlParameters: mParameters,
          success: function (oData, response) {
            if (oData.results.length === 0) {
              MessageToast.show("No Duplicates Available");
              this.oTable.setBusy(false);
              return;
            }
            const duplicateModel = new JSONModel(oData.results);
            this.getView().setModel(duplicateModel, "duplicateModel");

            if (!this.duplicateFragment) {
              this.duplicateFragment = sap.ui.xmlfragment(
                "qudgmaterialmassupload.fragments.DuplicateCheck",
                this
              );
              this.getView().addDependent(this.duplicateFragment);
            }

            this.duplicateFragment.open();
            this.oTable.setBusy(false);
          }.bind(this),
          error: function (oError) {
            MessageToast.show("Error calling function import", oError);
            this.oTable.setBusy(false);
          }.bind(this),
        });
      },

      onCloseDuplicateCheck: function () {
        this.duplicateFragment.close();
      },

      onEditRecord: function (oEvent) {
        var rowData = oEvent.getSource().getModel("selData").getData();
        var mParameters = {
          SNo: rowData.SNo,
          Reqid: this.reqid,
          Matnr: rowData.Matnr,
        };

        let oPayload = {
          SNo: rowData.SNo,
          Reqid: this.reqid,
          Matnr: rowData.Matnr,
          IsActiveEntity: true,
          PreserveChanges: true
        }
        let oModel = this.getOwnerComponent().getModel()
        oModel.callFunction('/ZP_QU_DG_MARA_MASSREQEdit', {
          method: 'POST',
          urlParameters: oPayload,
          success: function (oData, oRes) {
            let sURI = oData.__metadata.uri
            let key = sURI.match(/\/([^/]+\([^)]+\))$/)[1]
            this.getOwnerComponent().getRouter().navTo("RouteDetailsPage", { id: key })
          }.bind(this),
          error: function (oErr) {
            debugger
          }
        })

        // var mKeys = `ZP_QU_DG_MARA_MASSREQ(SNo=${rowData.SNo},Reqid='${this.reqid}',Matnr='',IsActiveEntity=true)`;
        // this.getOwnerComponent().getRouter().navTo("RouteDetailsPage", { id: mKeys });
      },

      onPressErrors: function (oEvent) {
        debugger;
        const oModel = this.getOwnerComponent().getModel();
        var rowData = oEvent.getSource().getModel("selData").getData();
        this.oWizard.setBusy(true);

        debugger;
        oModel.callFunction("/displayallerrors", {
          method: "POST",
          urlParameters: {
            SNo: rowData.SNo,
            Reqid: this.reqid,
            Matnr: rowData.Matnr,
            IsActiveEntity: true,
          },
          success: function (oData, oRes) {
            debugger;
            let sMsg = JSON.parse(oRes.headers["sap-message"]).message;
            MessageBox.error(sMsg);
            this.oWizard.setBusy(false);
          }.bind(this),
          error: function (oError) {
            this.oWizard.setBusy(false);
            MessageToast.show("Something went wrong...!!!", oError);
          }.bind(this),
        });
      },
      onPressProceedWihoutError: function (oEvent) {
        const oModel = this.getOwnerComponent().getModel();
        let oTable = this.SmartErrorTable;
        let oSmartChart = this.SmartErrorChart;

        const firstValidRecord = this._UploadedData.find(item => item.IsError === false);
        debugger;
        if (firstValidRecord) {
          this.getView().setBusy(true);
          oModel.callFunction("/ignore_error", {
            method: "POST",
            urlParameters: {
              Reqid: this.reqid,
            },
            success: function (oData, response) {
              debugger;
              MessageToast.show("Errors disregarded successfully..!!");
              oTable.rebindTable();
              oSmartChart.rebindChart();
              //this.getView().setBusy(false)

              //INITIATE WORKFLOW
              oModel.callFunction("/initiate_workflow", {
                method: "POST",
                urlParameters: {
                  SNo: firstValidRecord.SNo,
                  Reqid: this.reqid,
                  Matnr: "",
                  IsActiveEntity: true,

                },
                success: function (oData, response) {
                  this.getView().setBusy(false);
                  this._ReadErrorData()
                  MessageBox.success("Workflow initiated successfully...!!!");
                }.bind(this),
                error: function (oError) {
                  this.getView().setBusy(false);
                  MessageToast.show("Something went wrong...!!!", oError);
                }.bind(this),
              });
            }.bind(this),
            error: function (oError) {
              this.getView().setBusy(false);
              MessageToast.show("Something went wrong...!!!", oError);
            }.bind(this),
          });

        } else {
          MessageToast.show("No Valid Records found to proceed..!!!")
        }

      },

      onNavigateToAnotherApp: function () {
        var oCrossAppNavigator = sap.ushell.Container.getService(
          "CrossApplicationNavigation"
        ); // get a handle on the global XAppNav service
        var hash =
          (oCrossAppNavigator &&
            oCrossAppNavigator.hrefForExternal({
              target: {
                semanticObject: "ZMASSMATTMPLT",
                action: "manage",
              },
            })) ||
          ""; // generate the Hash to display a Supplier
        oCrossAppNavigator.toExternal({
          target: {
            shellHash: hash,
          },
        });
      },

      onPressCancel: function () {
        // Reset the wizard
        const oWizard = this.oWizard;
        oWizard.discardProgress(oWizard.getSteps()[0]); // Reset to the first step
        oWizard.setCurrentStep(oWizard.getSteps()[0]); // Ensure the wizard starts from the first step

        // Clear MultiComboBox selections
        this.oMultiComboBox = this.getView().byId("idMultiCombo");
        this.oMultiComboBox.setSelectedKeys([]);
        this.oMultiComboBox.setEditable(true);
        this.getView().byId("idRequest")?.setText("");

        this.getOwnerComponent().getModel("MaterialType")?.setData([]);

        this.reqid = '';

        // Clear SmartTable and SmartChart bindings
        if (this.SmartErrorTable) {
          this.SmartErrorTable.rebindTable();
        }
        if (this.SmartErrorChart) {
          this.SmartErrorChart.rebindChart();
        }

        // Reset any other UI elements (e.g., FileUploader, ProgressIndicator, etc.)
        const oTable = this.getView().byId("idMtype_table");
        if (oTable) {
          oTable.getItems().forEach(function (oItem) {
            const oFileUploader = oItem.getCells().find(cell => cell instanceof sap.ui.unified.FileUploader);
            if (oFileUploader) {
              oFileUploader.setValue("");
              oFileUploader.setValueState("None");
            }
          });
        }

        // Navigate to the main page
        const oRouter = this.getOwnerComponent().getRouter();
        oRouter.navTo("MainPage");
      },
      onSubmitopenFrag: async function () {
        try {
          const bValidate = await this._ValidateExcelFiles();

          if (bValidate) {
            var oView = this.getView();

            if (!this._oFragment) {
              Fragment.load({
                id: oView.getId(),
                name: "qudgmaterialmassupload.fragments.RequestingData",
                controller: this
              }).then(function (oFragment) {
                this._oFragment = oFragment;
                oView.addDependent(oFragment);
                oFragment.open(); // open the dialog
              }.bind(this));
            } else {
              this._oFragment.open();
            }
          } else {
            // Optionally show error/toast
            MessageToast.show("Please upload the file");
          }
        } catch (error) {
          console.error("Validation or fragment open failed:", error);
        }
      },
      onCancelFrag: function () {
        this.byId("requestPriorityInput").setValue("");
        this.byId("requestDescriptionInput").setValue("");
        this._oFragment.close();
      },

      // onValueHelpRequested: function () {
      //   const oView = this.getView();
      //   const oModel = oView.getModel(); // your OData model
      //   const sEntitySetPath = "/zi_qudg_requstpriority_vh";

      //   if (!this._oF4HelpDialog) {
      //     Fragment.load({
      //       id: oView.getId(),
      //       name: "qudgmaterialmassupload.fragments.F4HelpforRequestPriority",
      //       controller: this
      //     }).then(function (oDialog) {
      //       this._oF4HelpDialog = oDialog;
      //       oView.addDependent(oDialog);
      //       oDialog.setModel(oModel);
      //       oDialog.setSupportMultiselect(false);

      //       // Load data to dynamically generate table
      //       oModel.read(sEntitySetPath, {
      //         success: function (oData) {
      //           const aResults = oData.results;

      //           if (aResults.length === 0) {
      //             MessageToast.show("No data found.");
      //             return;
      //           }

      //           // Define required fields and their headers
      //           const aFieldMappings = [
      //             { key: "domvalue_l", label: "Request Priority" },
      //             { key: "Ddtext", label: "Description" }
      //           ];

      //           // Build columns
      //           const aColumns = aFieldMappings.map(function (field) {
      //             return new sap.m.Column({
      //               header: new sap.m.Label({ text: field.label })
      //             });
      //           });

      //           // Build row template
      //           const oTemplate = new sap.m.ColumnListItem({
      //             cells: aFieldMappings.map(function (field) {
      //               return new sap.m.Text({ text: "{" + field.key + "}" });
      //             })
      //           });

      //           // Create table
      //           const oTable = new sap.m.Table({
      //             columns: aColumns,
      //             mode: "SingleSelectLeft"
      //           });

      //           // Bind data to table
      //           oTable.bindItems({
      //             path: sEntitySetPath,
      //             template: oTemplate
      //           });

      //           // Attach to ValueHelpDialog
      //           oDialog.setTable(oTable);
      //           oDialog.open();
      //         },
      //         error: function () {
      //           MessageToast.show("Failed to load value help data.");
      //         }
      //       });
      //     }.bind(this));
      //   } else {
      //     this._oF4HelpDialog.open();
      //   }
      // },

      // onValueHelpOk: function (oEvent) {
      //   const oSelectedItem = oEvent.getParameter("tokens")[0];
      //   if (oSelectedItem) {
      //     const sKey = oSelectedItem.getKey();
      //     const sText = oSelectedItem.getText();
      //     const oInput = this.byId("requestPriorityInput");
      //     if (oInput) {
      //       oInput.setValue(sText);
      //     }
      //   }

      //   this._oF4HelpDialog.close();
      // },

      // onValueHelpCancel: function () {
      //   this._oF4HelpDialog.close();
      // },

      // onValueHelpAfterClose: function () {
      //   this._oF4HelpDialog.destroy();
      //   this._oF4HelpDialog = null;
      // },
      onValueHelpRequested: function () {
        const oView = this.getView();
        const oModel = oView.getModel();                            // OData v2 model
        const sEntitySetPath = "/zi_qudg_requstpriority_vh";

        if (!this._oF4HelpDialog) {
          sap.ui.core.Fragment.load({
            id: oView.getId(),
            name: "qudgmaterialmassupload.fragments.F4HelpforRequestPriority",
            controller: this
          }).then(function (oDialog) {
            this._oF4HelpDialog = oDialog;
            oView.addDependent(oDialog);
            oDialog.setModel(oModel);
            oDialog.setSupportMultiselect(false);

            // Tell ValueHelpDialog which fields are key/description so tokens work
            if (oDialog.setKey) { oDialog.setKey("domvalue_l"); }
            if (oDialog.setDescriptionKey) { oDialog.setDescriptionKey("Ddtext"); }

            // Preload to build columns and cache the list for local validation
            oModel.read(sEntitySetPath, {
              success: function (oData) {
                const aResults = oData.results || [];

                if (!aResults.length) {
                  sap.m.MessageToast.show("No data found.");
                  return;
                }

                // Cache allowed values for fast local validation later
                oView.setModel(new sap.ui.model.json.JSONModel(aResults), "ReqPrioVH");

                // Build columns dynamically
                const aFieldMappings = [
                  { key: "domvalue_l", label: "Request Priority" },
                  { key: "Ddtext", label: "Description" }
                ];

                const aColumns = aFieldMappings.map(function (field) {
                  return new sap.m.Column({
                    header: new sap.m.Label({ text: field.label })
                  });
                });

                const oTemplate = new sap.m.ColumnListItem({
                  cells: aFieldMappings.map(function (field) {
                    return new sap.m.Text({ text: "{" + field.key + "}" });
                  })
                });

                const oTable = new sap.m.Table({
                  columns: aColumns,
                  mode: "SingleSelectLeft"
                });

                // Bind table directly to the OData set
                oTable.bindItems({
                  path: sEntitySetPath,
                  template: oTemplate
                });

                oDialog.setTable(oTable);
                oDialog.open();
              },
              error: function () {
                sap.m.MessageToast.show("Failed to load value help data.");
              }
            });
          }.bind(this));
        } else {
          this._oF4HelpDialog.open();
        }
      },

      onValueHelpOk: function (oEvent) {
        const oSelectedToken = (oEvent.getParameter("tokens") || [])[0];
        const oInput = this.byId("requestPriorityInput");
        if (oSelectedToken && oInput) {
          const sKey = oSelectedToken.getKey();  // domvalue_l
          const sText = oSelectedToken.getText(); // Ddtext

          // Show a friendly text but keep the key if you need it on submit
          oInput.setValue(sText);
          oInput.data("priorityKey", sKey);
          oInput.setValueState(sap.ui.core.ValueState.None);
        }
        this._oF4HelpDialog.close();
      },

      onValueHelpCancel: function () {
        this._oF4HelpDialog.close();
      },

      /**
       * Strict validator: if user typed something that is NOT in the VH list,
       * clear the field and show an error/toast.
       */
      onPriorityChange: function (oEvent) {
        const oInput = oEvent.getSource();
        const sVal = (oInput.getValue() || "").trim();
        const oView = this.getView();

        if (!sVal) {
          oInput.setValueState(sap.ui.core.ValueState.None);
          oInput.data("priorityKey", null);
          return;
        }

        // 1) Try local validation from the cached VH list
        const oVHModel = oView.getModel("ReqPrioVH");
        if (oVHModel) {
          const aList = oVHModel.getData() || [];
          const oHit = aList.find(function (r) {
            return r.domvalue_l === sVal || r.Ddtext === sVal;
          });

          if (oHit) {
            // Normalize: set display text and remember key
            oInput.setValue(oHit.Ddtext || oHit.domvalue_l);
            oInput.data("priorityKey", oHit.domvalue_l);
            oInput.setValueState(sap.ui.core.ValueState.None);
            return;
          }

          // No local hit → mark invalid
          markInvalid();
          return;
        }

        // 2) If no cache yet, validate against backend with an OR filter
        const oModel = oView.getModel();
        const sEntitySetPath = "/zi_qudg_requstpriority_vh";
        const Filter = sap.ui.model.Filter;
        const FO = sap.ui.model.FilterOperator;

        const oOrFilter = new Filter({
          filters: [
            new Filter("domvalue_l", FO.EQ, sVal),
            new Filter("Ddtext", FO.EQ, sVal)
          ],
          and: false
        });

        oModel.read(sEntitySetPath, {
          filters: [oOrFilter],
          success: function (oData) {
            const aRes = oData.results || [];
            if (aRes.length) {
              // Optionally cache the whole list later; for now accept first hit
              const r = aRes[0];
              oInput.setValue(r.Ddtext || r.domvalue_l);
              oInput.data("priorityKey", r.domvalue_l);
              oInput.setValueState(sap.ui.core.ValueState.None);
            } else {
              markInvalid();
            }
          }.bind(this),
          error: markInvalid
        });

        function markInvalid() {
          oInput.setValue("");
          oInput.data("priorityKey", null);
          oInput.setValueState(sap.ui.core.ValueState.Error);
          oInput.setValueStateText("Please choose a value using F4.");
          sap.m.MessageToast.show("Please choose a value from the list (F4).");
        }
      },
      onFilterBarSearch: function (oEvent) {
        const oFilterBar = oEvent.getSource();
        const oTable = oFilterBar.getParent().getTable();
        if (oTable) {
        }
      },



    });
  }
);
